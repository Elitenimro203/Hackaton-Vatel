-- =====================================================================
-- PATCH VENTE (30/11/2026) : réglages de l'établissement et verrou du paiement simulé.
-- Sans ce verrou, n'importe quel élève connecté pouvait appeler recharger_mobile_money depuis la console
-- du navigateur et se créditer 50 000 F sans payer. En production, on met paiement_simule à false :
-- seul un vrai paiement confirmé côté serveur (webhook de l'agrégateur) crédite alors un solde.
-- À coller tel quel dans Supabase > SQL Editor (relançable).
-- =====================================================================

-- 1. RÉGLAGES : une seule ligne par base (une base = un établissement)
create table if not exists public.reglages_etablissement (
  id boolean primary key default true check (id),
  paiement_simule boolean not null default true,
  modifie_le timestamptz not null default now()
);
insert into public.reglages_etablissement (id) values (true) on conflict (id) do nothing;

alter table public.reglages_etablissement enable row level security;
drop policy if exists reglages_etablissement_lecture on public.reglages_etablissement;
create policy reglages_etablissement_lecture on public.reglages_etablissement
  for select to authenticated using (true);
-- Aucune règle d'écriture : on le change seulement dans le SQL Editor
revoke insert, update, delete on public.reglages_etablissement from anon, authenticated;

-- 2. RECHARGE MOBILE MONEY : refusée dès que le paiement simulé est coupé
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

-- Pour un vrai client, avant l'ouverture :
--   update public.reglages_etablissement set paiement_simule = false, modifie_le = now();
