-- =====================================================================
-- PATCH PAIEMENT RÉEL (30/11/2026) : recharge Mobile Money par l'agrégateur CinetPay.
-- Le navigateur ne crédite jamais un solde. Il demande un paiement « en attente » ; seul le serveur Vercel,
-- après avoir revérifié le statut chez CinetPay, confirme le paiement avec une clé que le navigateur ne connaît pas.
-- À coller tel quel dans Supabase > SQL Editor (relançable). Prérequis : patch_vente.sql.
-- =====================================================================

-- 1. CLÉ DU SERVEUR : lue seulement par confirmer_paiement, jamais par l'appli (aucune règle RLS = aucun accès)
create table if not exists public.secret_serveur (
  id boolean primary key default true check (id),
  cle text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.secret_serveur (id) values (true) on conflict (id) do nothing;
alter table public.secret_serveur enable row level security;
revoke all on public.secret_serveur from anon, authenticated;

-- 2. PAIEMENTS : un par tentative de recharge (identifiant = transaction_id envoyé à CinetPay)
create table if not exists public.paiements (
  id          text primary key,
  eleve_id    uuid not null references public.profiles (id) on delete cascade,
  payeur_id   uuid not null references public.profiles (id) on delete cascade,
  montant     integer not null check (montant between 500 and 50000 and montant % 5 = 0),
  operateur   text not null,
  statut      text not null default 'en_attente' check (statut in ('en_attente', 'reussi', 'echoue')),
  moyen       text,
  cree_le     timestamptz not null default now(),
  confirme_le timestamptz
);
create index if not exists paiements_payeur on public.paiements (payeur_id, cree_le desc);

alter table public.paiements enable row level security;
drop policy if exists paiements_lecture on public.paiements;
create policy paiements_lecture on public.paiements
  for select to authenticated
  using (payeur_id = auth.uid() or eleve_id = auth.uid() or public.mon_role() = 'admin');
revoke insert, update, delete on public.paiements from anon, authenticated;

-- 3. DÉMARRER : vérifie qui paie pour qui et combien, puis crée le paiement en attente
create or replace function public.demarrer_paiement(p_eleve_id uuid, p_montant integer, p_operateur text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  identifiant text;
  eleve record;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'message', 'Connectez-vous pour recharger.');
  end if;
  if coalesce((select paiement_simule from public.reglages_etablissement where id), true) then
    return jsonb_build_object('ok', false, 'message', 'Cette cantine est en paiement simulé.');
  end if;
  if public.mon_role() is null or public.mon_role() not in ('eleve', 'parent') then
    return jsonb_build_object('ok', false, 'message', 'La recharge Mobile Money est réservée aux élèves et aux parents.');
  end if;
  if not (p_eleve_id = auth.uid() or public.est_parent_de(p_eleve_id)) then
    return jsonb_build_object('ok', false, 'message', 'Vous ne pouvez recharger que votre compte ou celui de votre enfant.');
  end if;
  if p_montant is null or p_montant < 500 or p_montant > 50000 or p_montant % 5 <> 0 then
    return jsonb_build_object('ok', false, 'message', 'Montant possible : de 500 à 50 000 F, par multiples de 5 F.');
  end if;
  if p_operateur is null or p_operateur not in ('Wave', 'Orange Money', 'MTN MoMo', 'Moov Money') then
    return jsonb_build_object('ok', false, 'message', 'Opérateur inconnu.');
  end if;
  if (select count(*) from public.paiements
      where payeur_id = auth.uid() and statut = 'en_attente' and cree_le > now() - interval '10 minutes') >= 5 then
    return jsonb_build_object('ok', false, 'message', 'Trop de paiements en attente. Réessayez dans quelques minutes.');
  end if;

  select id, nom, email into eleve from public.profiles where id = p_eleve_id and role = 'eleve';
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Compte élève introuvable.');
  end if;

  identifiant := 'CJ' || to_char(now() at time zone 'Africa/Abidjan', 'YYMMDDHH24MISS') || substr(md5(random()::text), 1, 8);
  insert into public.paiements (id, eleve_id, payeur_id, montant, operateur)
  values (identifiant, p_eleve_id, auth.uid(), p_montant, p_operateur);

  return jsonb_build_object(
    'ok', true,
    'transaction_id', identifiant,
    'montant', p_montant,
    'nom', (select nom from public.profiles where id = auth.uid()),
    'email', (select email from public.profiles where id = auth.uid()),
    'beneficiaire', eleve.nom
  );
end;
$$;

-- 4. CONFIRMER : appelé seulement par le serveur (clé secrète), après vérification chez CinetPay.
-- p_statut : ACCEPTED, REFUSED ou autre (encore en attente). Relançable sans double crédit.
create or replace function public.confirmer_paiement(p_cle text, p_transaction_id text, p_statut text, p_montant integer, p_moyen text default null)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  paiement record;
begin
  if p_cle is null or p_cle <> (select cle from public.secret_serveur where id) then
    raise exception 'Clé du serveur invalide.';
  end if;

  select * into paiement from public.paiements where id = p_transaction_id for update;
  if not found then
    return 'inconnu';
  end if;
  if paiement.statut <> 'en_attente' then
    return paiement.statut;
  end if;

  if p_statut = 'ACCEPTED' then
    if p_montant is distinct from paiement.montant then
      update public.paiements set statut = 'echoue', moyen = p_moyen, confirme_le = now() where id = paiement.id;
      return 'echoue';
    end if;
    update public.paiements set statut = 'reussi', moyen = p_moyen, confirme_le = now() where id = paiement.id;
    update public.profiles set solde = solde + paiement.montant where id = paiement.eleve_id;
    insert into public.mouvements (eleve_id, montant, motif)
    values (paiement.eleve_id, paiement.montant, 'Recharge ' || paiement.operateur);
    return 'reussi';
  end if;

  if p_statut = 'REFUSED' then
    update public.paiements set statut = 'echoue', moyen = p_moyen, confirme_le = now() where id = paiement.id;
    return 'echoue';
  end if;

  return 'en_attente';
end;
$$;

revoke execute on function public.demarrer_paiement(uuid, integer, text) from public, anon;
grant  execute on function public.demarrer_paiement(uuid, integer, text) to authenticated;
-- Le serveur l'appelle avec la clé publique : c'est la clé secrète en paramètre qui protège la fonction
revoke execute on function public.confirmer_paiement(text, text, text, integer, text) from public;
grant  execute on function public.confirmer_paiement(text, text, text, integer, text) to anon, authenticated;

-- Le suivi du paiement se met à jour en direct sur le téléphone
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'paiements') then
    alter publication supabase_realtime add table public.paiements;
  end if;
end $$;

-- Mise en service : copier la clé ci-dessous dans Vercel (variable PAIEMENT_CLE_SERVEUR), puis
--   update public.reglages_etablissement set paiement_simule = false, modifie_le = now();
select cle as a_copier_dans_vercel_PAIEMENT_CLE_SERVEUR from public.secret_serveur;
