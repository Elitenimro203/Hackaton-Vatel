-- CantiJuste · lot 2 de l'audit (01/12). À coller dans Supabase > SQL Editor. Relançable. Copie des fonctions de schema.sql.
-- 1. La recharge simulée ne crédite plus que les comptes de démonstration (un inconnu inscrit sur la démo ne se crédite pas 50 000 F).
-- 2. notes_des_plats() pour la carte « On te conseille » d'À table.

-- Compte de démonstration : adresses …demo@cantijuste.ci (comptes « Essayer en un clic ») et …@demo.cantijuste.ci (historique)
create or replace function public.est_compte_demo(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_id and (email like '%.demo@cantijuste.ci' or email like '%@demo.cantijuste.ci')
  );
$$;

revoke execute on function public.est_compte_demo(uuid) from public, anon, authenticated;

-- 2. RECHARGE MOBILE MONEY : refusée dès que le paiement simulé est coupé, et réservée aux comptes de démonstration
create or replace function public.recharger_mobile_money(p_eleve_id uuid, p_montant integer, p_operateur text default 'Wave')
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return 'Connectez-vous pour recharger.';
  end if;
  if not coalesce((select paiement_simule from public.reglages_etablissement where id), false) then
    return 'Le paiement Mobile Money n''est pas encore ouvert dans cette cantine. Rechargez au guichet.';
  end if;
  -- Paiement simulé : seulement pour les comptes de démonstration (un inconnu inscrit sur la démo ne se crédite pas)
  if not public.est_compte_demo(p_eleve_id) then
    return 'La recharge simulée est réservée aux comptes de démonstration. Rechargez au guichet.';
  end if;
  if public.mon_role() is null or public.mon_role() not in ('eleve', 'parent') then
    return 'La recharge Mobile Money est réservée aux élèves et aux parents.';
  end if;
  if not (p_eleve_id = auth.uid() or public.est_parent_de(p_eleve_id)) then
    return 'Vous ne pouvez recharger que votre compte ou celui de votre enfant.';
  end if;
  if p_montant is null or p_montant < 500 then
    return 'Le montant minimum est de 500 F par recharge.';
  end if;
  if p_montant > 50000 then
    return 'Le montant maximum est de 50 000 F par recharge.';
  end if;
  if p_operateur is null or p_operateur not in ('Wave', 'Orange Money', 'MTN MoMo', 'Moov Money') then
    return 'Opérateur inconnu.';
  end if;

  update public.profiles set solde = solde + p_montant
  where id = p_eleve_id and role = 'eleve';
  if not found then
    return 'Compte élève introuvable.';
  end if;

  insert into public.mouvements (eleve_id, montant, motif)
  values (p_eleve_id, p_montant, 'Recharge ' || p_operateur);

  return 'ok';
end;
$$;

revoke execute on function public.recharger_mobile_money(uuid, integer, text) from public, anon;
grant  execute on function public.recharger_mobile_money(uuid, integer, text) to authenticated;

-- =====================================================================
-- « Pour toi cette semaine » (01/12) : notes moyennes des plats et ma propre note, pour suggérer un plat à l'élève.
-- Seulement des moyennes et des nombres : jamais le nom ni le commentaire d'un autre élève. Relançable.
-- =====================================================================
create or replace function public.notes_des_plats()
returns table (plat text, note numeric, nombre_avis integer, ma_note numeric)
language sql
stable
security definer
set search_path = public
as $$
  select
    a.plat,
    round(avg(a.etoiles), 1),
    count(*)::integer,
    round(avg(a.etoiles) filter (where a.eleve_id = auth.uid()), 1)
  from public.avis a
  where auth.uid() is not null
  group by a.plat;
$$;

revoke execute on function public.notes_des_plats() from public, anon;
grant  execute on function public.notes_des_plats() to authenticated;
