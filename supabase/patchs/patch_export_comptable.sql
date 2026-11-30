-- =====================================================================
-- PATCH EXPORT COMPTABLE (30/11/2026) : journal des opérations, synthèse avec encaissements Mobile Money
-- (rapprochement avec le relevé CinetPay) et relevé des repas des employés, sur une période choisie.
-- Lecture seule, réservé à l'admin. À coller tel quel dans Supabase > SQL Editor (relançable).
-- Les périodes sont en jours d'Abidjan : du p_debut inclus au p_fin exclu.
-- =====================================================================

-- Catégorie comptable d'un mouvement du porte-monnaie, d'après son motif
create or replace function public.categorie_mouvement(p_motif text, p_montant integer)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_motif like 'Repas : %' then 'Repas'
    when p_motif like 'Remboursement%' then 'Remboursement'
    when p_motif like 'Absence signalée%' then 'Remboursement d''absence'
    when p_motif like 'Recharge %' then 'Recharge Mobile Money'
    when p_montant > 0 then 'Crédit au guichet'
    else 'Autre débit'
  end;
$$;

-- 1. LE JOURNAL : chaque mouvement de la période, du plus ancien au plus récent
create or replace function public.journal_comptable(p_debut date, p_fin date)
returns table (
  date_heure timestamptz,
  compte     text,
  email      text,
  tarif      text,
  categorie  text,
  libelle    text,
  montant    integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  return query
    select m.cree_le, p.nom, p.email,
           case when p.type_usager = 'employe' then 'Employé' else 'Élève' end,
           public.categorie_mouvement(m.motif, m.montant), m.motif, m.montant
    from public.mouvements m
    join public.profiles p on p.id = m.eleve_id
    where (m.cree_le at time zone 'Africa/Abidjan')::date >= p_debut
      and (m.cree_le at time zone 'Africa/Abidjan')::date < p_fin
    order by m.cree_le, m.id;
end;
$$;

-- 2. LA SYNTHÈSE : totaux par catégorie, encaissements en ligne par opérateur, avances des convives
create or replace function public.synthese_comptable(p_debut date, p_fin date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  limite_debut timestamptz := p_debut::timestamp at time zone 'Africa/Abidjan';
  limite_fin timestamptz := p_fin::timestamp at time zone 'Africa/Abidjan';
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  return jsonb_build_object(
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('categorie', categorie, 'nombre', nombre, 'total', total) order by categorie)
      from (
        select public.categorie_mouvement(motif, montant) as categorie, count(*) as nombre, sum(montant) as total
        from public.mouvements
        where cree_le >= limite_debut and cree_le < limite_fin
        group by 1
      ) c
    ), '[]'::jsonb),
    'encaissements_en_ligne', coalesce((
      select jsonb_agg(jsonb_build_object('operateur', operateur, 'nombre', nombre, 'total', total) order by operateur)
      from (
        select operateur, count(*) as nombre, sum(montant) as total
        from public.paiements
        where statut = 'reussi' and confirme_le >= limite_debut and confirme_le < limite_fin
        group by operateur
      ) e
    ), '[]'::jsonb),
    'paiements_echoues', (
      select count(*) from public.paiements
      where statut = 'echoue' and cree_le >= limite_debut and cree_le < limite_fin
    ),
    'paiements_en_attente', (select count(*) from public.paiements where statut = 'en_attente' and cree_le < limite_fin),
    -- Argent déjà versé par les convives et pas encore consommé (dette de la cantine envers eux) :
    -- les soldes d'aujourd'hui, moins les mouvements arrivés depuis la date voulue (période en cours : les soldes d'aujourd'hui)
    'avances_ouverture', (select coalesce(sum(solde), 0) from public.profiles)
                         - (select coalesce(sum(montant), 0) from public.mouvements where cree_le >= limite_debut and limite_debut < now()),
    'avances_cloture', (select coalesce(sum(solde), 0) from public.profiles)
                       - (select coalesce(sum(montant), 0) from public.mouvements where cree_le >= limite_fin and limite_fin < now())
  );
end;
$$;

-- 3. LE RELEVÉ DES EMPLOYÉS : repas de chaque employé sur la période, pour l'employeur
create or replace function public.releve_employes(p_debut date, p_fin date)
returns table (
  nom     text,
  email   text,
  repas   integer,
  servis  integer,
  montant integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  return query
    select p.nom, p.email,
           count(*)::integer,
           count(*) filter (where r.statut = 'servie')::integer,
           sum(r.montant)::integer
    from public.reservations r
    join public.profiles p on p.id = r.eleve_id
    join public.menus m on m.id = r.menu_id
    where p.type_usager = 'employe'
      and r.statut <> 'annulee'
      and m.jour >= p_debut and m.jour < p_fin
    group by p.id, p.nom, p.email
    order by p.nom;
end;
$$;

revoke execute on function public.journal_comptable(date, date)  from public, anon;
revoke execute on function public.synthese_comptable(date, date) from public, anon;
revoke execute on function public.releve_employes(date, date)    from public, anon;
grant  execute on function public.journal_comptable(date, date)  to authenticated;
grant  execute on function public.synthese_comptable(date, date) to authenticated;
grant  execute on function public.releve_employes(date, date)    to authenticated;
