-- =====================================================================
-- DROITS REPAS : chaque établissement choisit qui paie le repas du personnel.
--   payant        : l'employé paie le prix employé du plat (comportement d'avant)
--   offert        : l'établissement paie tout
--   plafonne      : X repas offerts par mois, puis l'employé paie le prix employé
--   participation : l'employé paie une part fixe (jamais plus que le prix employé)
-- Les élèves paient toujours le prix élève. La part payée par l'établissement est gardée sur chaque réservation.
-- À coller tel quel dans Supabase > SQL Editor (relançable).
-- =====================================================================

-- 1. RÈGLE DU REPAS (une ligne par base)
create table if not exists public.reglages_repas (
  id boolean primary key default true check (id),
  regle text not null default 'payant' check (regle in ('payant', 'offert', 'plafonne', 'participation')),
  repas_offerts_mois integer not null default 22 check (repas_offerts_mois between 1 and 93),
  part_employe integer not null default 300 check (part_employe between 0 and 100000),
  modifie_le timestamptz not null default now(),
  modifie_par uuid references public.profiles (id) on delete set null
);
insert into public.reglages_repas (id) values (true) on conflict (id) do nothing;

alter table public.reglages_repas enable row level security;
grant select on public.reglages_repas to authenticated;
revoke insert, update, delete on public.reglages_repas from anon, authenticated;
drop policy if exists reglages_repas_lecture on public.reglages_repas;
create policy reglages_repas_lecture on public.reglages_repas
  for select to authenticated using (true);

-- 2. PART DE L'ÉTABLISSEMENT SUR CHAQUE RÉSERVATION
alter table public.reservations add column if not exists part_hotel integer not null default 0 check (part_hotel >= 0);
-- Un repas offert coûte 0 F à l'employé : le montant peut valoir 0
alter table public.reservations drop constraint if exists reservations_montant_check;
alter table public.reservations add constraint reservations_montant_check check (montant >= 0);

-- 3. REPAS OFFERTS DÉJÀ PRIS PAR UNE PERSONNE LE MOIS D'UN JOUR DONNÉ
create or replace function public.repas_offerts_du_mois(p_eleve_id uuid, p_jour date)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.reservations
  where eleve_id = p_eleve_id
    and statut <> 'annulee'
    and montant = 0
    and part_hotel > 0
    and date_trunc('month', jour) = date_trunc('month', p_jour);
$$;

revoke execute on function public.repas_offerts_du_mois(uuid, date) from public, anon, authenticated;

-- 4. PRIX D'UN REPAS POUR UN PROFIL, SELON LA RÈGLE
create or replace function public.prix_du_repas(p_profil public.profiles, p_menu public.menus)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  reglage public.reglages_repas;
begin
  if p_profil.type_usager is distinct from 'employe' then
    return p_menu.prix;
  end if;
  select * into reglage from public.reglages_repas where id;
  if not found or reglage.regle = 'payant' then
    return p_menu.prix_employe;
  end if;
  if reglage.regle = 'offert' then
    return 0;
  end if;
  if reglage.regle = 'participation' then
    return least(reglage.part_employe, p_menu.prix_employe);
  end if;
  -- plafonné
  if public.repas_offerts_du_mois(p_profil.id, p_menu.jour) < reglage.repas_offerts_mois then
    return 0;
  end if;
  return p_menu.prix_employe;
end;
$$;

revoke execute on function public.prix_du_repas(public.profiles, public.menus) from public, anon, authenticated;

-- 5. CE QUE VOIT L'EMPLOYÉ : { regle, part_employe, repas_offerts_mois, offerts_pris, offerts_restants }
create or replace function public.mon_droit_repas()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  reglage public.reglages_repas;
  pris    integer;
begin
  if auth.uid() is null then
    return null;
  end if;
  select * into reglage from public.reglages_repas where id;
  pris := public.repas_offerts_du_mois(auth.uid(), current_date);
  return jsonb_build_object(
    'regle', coalesce(reglage.regle, 'payant'),
    'part_employe', reglage.part_employe,
    'repas_offerts_mois', reglage.repas_offerts_mois,
    'offerts_pris', pris,
    'offerts_restants', greatest(coalesce(reglage.repas_offerts_mois, 0) - pris, 0)
  );
end;
$$;

revoke execute on function public.mon_droit_repas() from public, anon;
grant  execute on function public.mon_droit_repas() to authenticated;

-- 6. ADMIN : CHANGER LA RÈGLE. Renvoie { ok, message }.
create or replace function public.enregistrer_regle_repas(p_regle text, p_repas_offerts_mois integer, p_part_employe integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Réservé à la direction.');
  end if;
  if p_regle is null or p_regle not in ('payant', 'offert', 'plafonne', 'participation') then
    return jsonb_build_object('ok', false, 'message', 'Choisissez une règle.');
  end if;
  if p_regle = 'plafonne' and (p_repas_offerts_mois is null or p_repas_offerts_mois not between 1 and 93) then
    return jsonb_build_object('ok', false, 'message', 'Le nombre de repas offerts va de 1 à 93 par mois.');
  end if;
  if p_regle = 'participation' and (p_part_employe is null or p_part_employe not between 0 and 100000) then
    return jsonb_build_object('ok', false, 'message', 'La part de l''employé doit être un montant positif.');
  end if;

  update public.reglages_repas set
    regle = p_regle,
    repas_offerts_mois = coalesce(case when p_regle = 'plafonne' then p_repas_offerts_mois end, repas_offerts_mois),
    part_employe = coalesce(case when p_regle = 'participation' then p_part_employe end, part_employe),
    modifie_le = now(),
    modifie_par = auth.uid()
  where id;

  return jsonb_build_object('ok', true, 'message', 'ok');
end;
$$;

revoke execute on function public.enregistrer_regle_repas(text, integer, integer) from public, anon;
grant  execute on function public.enregistrer_regle_repas(text, integer, integer) to authenticated;

-- 7. ADMIN : BILAN DU MOIS { repas_employes, repas_offerts, part_hotel, part_employes }
create or replace function public.bilan_droits_repas(p_mois date default current_date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'repas_employes', count(*),
      'repas_offerts', count(*) filter (where r.montant = 0 and r.part_hotel > 0),
      'part_hotel', coalesce(sum(r.part_hotel), 0),
      'part_employes', coalesce(sum(r.montant), 0)
    )
    from public.reservations r
    join public.profiles p on p.id = r.eleve_id
    where p.type_usager = 'employe'
      and r.statut <> 'annulee'
      and date_trunc('month', r.jour) = date_trunc('month', p_mois)
  );
end;
$$;

revoke execute on function public.bilan_droits_repas(date) from public, anon;
grant  execute on function public.bilan_droits_repas(date) to authenticated;

-- 8. RÉSERVATION : le prix suit la règle du repas
create or replace function public.reserver(
  p_menu_id bigint,
  p_creneau time default null,
  p_accepte_allergie boolean default false,
  p_alternative boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  menu_choisi     public.menus;
  profil          public.profiles;
  plat_choisi     text;
  allergenes_plat text[];
  risques         text[];
  prix_a_payer    integer;
  nouveau_code    text;
  reglages        public.reglages_file;
  part_hotel_repas integer;
begin
  if auth.uid() is null then
    return public.reponse_refus('Connecte-toi pour réserver.');
  end if;
  if public.mon_role() is distinct from 'eleve' then
    return public.reponse_refus('Seul un élève ou un employé peut réserver un repas.');
  end if;

  select * into menu_choisi from public.menus where id = p_menu_id;
  if not found then
    return public.reponse_refus('Ce menu n''existe pas.');
  end if;
  if menu_choisi.retire then
    return public.reponse_refus('Ce plat a été retiré du menu.');
  end if;
  if now() >= public.heure_limite(menu_choisi.jour) then
    return public.reponse_refus('Trop tard : on réserve au plus tard la veille à 18 h.');
  end if;
  if coalesce(p_alternative, false) and trim(menu_choisi.plat_alternatif) = '' then
    return public.reponse_refus('Pas de plat de remplacement ce jour-là.');
  end if;

  -- Verrou sur le profil : deux réservations en même temps ne peuvent pas dépasser le solde
  select * into profil from public.profiles where id = auth.uid() for update;
  if not found then
    return public.reponse_refus('Profil introuvable.');
  end if;

  -- Un seul repas par jour, quel que soit le plat choisi
  if exists (
    select 1 from public.reservations
    where eleve_id = auth.uid() and jour = menu_choisi.jour and statut <> 'annulee'
  ) then
    return public.reponse_refus('Tu as déjà ton repas ce jour-là. Annule-le dans Mes repas pour changer de plat.');
  end if;

  -- Créneau de passage : un des 7 créneaux, et pas au plafond (75 % de ce que les guichets servent en 10 min)
  if p_creneau is not null then
    if p_creneau not in (time '11:50', time '12:00', time '12:10', time '12:20', time '12:30', time '12:40', time '12:50') then
      return public.reponse_refus('Ce créneau n''existe pas.');
    end if;
    select * into reglages from public.reglages_file where id = 1;
    if (
      select count(*) from public.reservations
      where jour = menu_choisi.jour and creneau = p_creneau and statut <> 'annulee'
    ) >= public.plafond_creneau(reglages) then
      return public.reponse_refus('Ce créneau est complet : choisis-en un autre.');
    end if;
  end if;

  if coalesce(p_alternative, false) then
    plat_choisi := menu_choisi.plat_alternatif;
    allergenes_plat := menu_choisi.allergenes_alternatif;
  else
    plat_choisi := menu_choisi.plat;
    allergenes_plat := menu_choisi.allergenes;
  end if;

  risques := array(select unnest(allergenes_plat) intersect select unnest(profil.allergies) order by 1);
  -- Les allergies écrites à la main comptent aussi (nom du plat et ingrédients de la recette)
  risques := risques || public.allergies_libres_du_plat(profil.autre_allergie, p_menu_id, coalesce(p_alternative, false));
  if cardinality(risques) > 0 and not coalesce(p_accepte_allergie, false) then
    return public.reponse_refus('Ce plat contient une de tes allergies : confirme pour réserver quand même.', risques);
  end if;

  -- Prix selon la règle du repas de l'établissement (employé) ou le prix élève ; la part de l'hôtel est gardée pour l'export
  prix_a_payer := public.prix_du_repas(profil, menu_choisi);
  part_hotel_repas := case when profil.type_usager = 'employe' then greatest(menu_choisi.prix_employe - prix_a_payer, 0) else 0 end;
  if profil.solde < prix_a_payer then
    return public.reponse_refus('Solde insuffisant : recharge ton compte.');
  end if;

  loop
    nouveau_code := lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (
      select 1 from public.reservations
      where jour = menu_choisi.jour and code_retrait = nouveau_code and statut <> 'annulee'
    );
  end loop;

  insert into public.reservations (eleve_id, menu_id, jour, code_retrait, montant, part_hotel, creneau, alternative)
  values (auth.uid(), p_menu_id, menu_choisi.jour, nouveau_code, prix_a_payer, part_hotel_repas, p_creneau, coalesce(p_alternative, false));

  update public.profiles set solde = solde - prix_a_payer where id = auth.uid();

  -- Un repas offert ne bouge pas le solde : pas de ligne dans l'historique d'argent
  if prix_a_payer > 0 then
    insert into public.mouvements (eleve_id, montant, motif)
    values (auth.uid(), -prix_a_payer, 'Repas : ' || plat_choisi);
  end if;

  -- L'élève a confirmé malgré son allergie : ses parents sont prévenus
  if cardinality(risques) > 0 then
    insert into public.alertes (eleve_id, menu_id, allergenes, message)
    values (
      auth.uid(),
      p_menu_id,
      risques,
      coalesce(nullif(trim(profil.nom), ''), 'Votre enfant') || ' a réservé « ' || plat_choisi
        || ' » malgré son allergie (' || replace(array_to_string(risques, ', '), 'oeuf', 'œuf') || ').'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'message', 'ok',
    'alerte_allergie', case when cardinality(risques) > 0 then to_jsonb(risques) end,
    'code_retrait', nouveau_code
  );
exception
  when unique_violation then
    return public.reponse_refus('Tu as déjà ton repas ce jour-là. Annule-le dans Mes repas pour changer de plat.');
end;
$$;

revoke execute on function public.reserver(bigint, time, boolean, boolean) from public, anon;
grant  execute on function public.reserver(bigint, time, boolean, boolean) to authenticated;

-- 9. ANNULATION : un repas offert se libère sans remboursement
create or replace function public.annuler(p_reservation_id bigint)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  resa      public.reservations;
  jour_menu date;
  nom_plat  text;
begin
  if auth.uid() is null then
    return 'Connecte-toi pour annuler.';
  end if;

  select * into resa from public.reservations where id = p_reservation_id for update;
  if not found or (resa.eleve_id <> auth.uid() and public.mon_role() is distinct from 'admin') then
    return 'Réservation introuvable.';
  end if;
  if resa.statut <> 'reservee' then
    return 'Cette réservation est déjà annulée ou servie.';
  end if;

  select jour, case when resa.alternative then plat_alternatif else plat end
  into jour_menu, nom_plat
  from public.menus where id = resa.menu_id;
  if now() >= public.heure_limite(jour_menu) then
    return 'Trop tard : on annule au plus tard la veille à 18 h, le repas est déjà prévu.';
  end if;

  update public.reservations set statut = 'annulee' where id = resa.id;
  -- Un repas offert (0 F) n'a rien à rembourser
  if resa.montant > 0 then
    update public.profiles set solde = solde + resa.montant where id = resa.eleve_id;
    insert into public.mouvements (eleve_id, montant, motif)
    values (resa.eleve_id, resa.montant, 'Remboursement : ' || nom_plat);
  end if;

  return 'ok';
end;
$$;
