-- =====================================================================
-- PATCH DONNÉES PERSONNELLES (30/11/2026) : consentement enregistré à l'inscription et suppression
-- du compte par son titulaire (droit à l'effacement), sans perdre l'historique comptable.
-- À coller tel quel dans Supabase > SQL Editor (relançable). Prérequis : patch_inscription_controlee.sql.
-- =====================================================================

-- 1. CONSENTEMENT : date à laquelle la personne a accepté la politique de confidentialité
alter table public.profiles add column if not exists consentement_le timestamptz;
alter table public.profiles add column if not exists supprime_le timestamptz;

create or replace function public.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  role_demande text := new.raw_user_meta_data ->> 'role';
  type_demande text := new.raw_user_meta_data ->> 'type_usager';
  nom_saisi text := coalesce(new.raw_user_meta_data ->> 'nom', '');
  consentement timestamptz := case when new.raw_user_meta_data ->> 'consentement' = 'true' then now() end;
  inscrit record;
begin
  select * into inscrit from public.inscrits where email = lower(new.email);

  if found then
    insert into public.profiles (id, email, nom, role, type_usager, consentement_le)
    values (new.id, new.email, coalesce(nullif(trim(nom_saisi), ''), inscrit.nom), 'eleve', inscrit.type_usager, consentement)
    on conflict (id) do nothing;
    return new;
  end if;

  if role_demande is distinct from 'parent'
     and coalesce((select inscription_controlee from public.reglages_etablissement where id), false) then
    raise exception 'INSCRIPTION_HORS_LISTE : cette adresse n''est pas sur la liste de l''établissement.';
  end if;

  insert into public.profiles (id, email, nom, role, type_usager, consentement_le)
  values (
    new.id,
    new.email,
    nom_saisi,
    case when role_demande in ('eleve', 'parent') then role_demande else 'eleve' end,
    case when type_demande in ('eleve', 'employe') then type_demande else 'eleve' end,
    consentement
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 2. SUPPRIMER MON COMPTE : efface nom, e-mail, allergies, liens et avis écrits ; garde les montants
-- (obligation comptable) sous un nom anonyme. Refusé tant qu'il reste de l'argent ou un repas à venir.
create or replace function public.supprimer_mes_donnees()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  moi record;
  adresse_anonyme text;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'message', 'Connectez-vous d''abord.');
  end if;
  select * into moi from public.profiles where id = auth.uid() for update;
  if not found or moi.supprime_le is not null then
    return jsonb_build_object('ok', false, 'message', 'Compte introuvable.');
  end if;
  if moi.role = 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Un compte administrateur se retire par un autre administrateur.');
  end if;
  if moi.solde > 0 then
    return jsonb_build_object('ok', false, 'message', 'Il reste de l''argent sur ce compte : demandez son remboursement à la cantine avant de le supprimer.');
  end if;
  if exists (select 1 from public.reservations where eleve_id = moi.id and statut = 'reservee'
             and jour >= (now() at time zone 'Africa/Abidjan')::date) then
    return jsonb_build_object('ok', false, 'message', 'Un repas est encore réservé : annulez-le avant de supprimer le compte.');
  end if;

  adresse_anonyme := 'supprime-' || moi.id || '@invalide.cantijuste';

  delete from public.liens_parent where parent_id = moi.id or eleve_id = moi.id;
  delete from public.codes_parent where eleve_id = moi.id;
  delete from public.alertes where eleve_id = moi.id;
  delete from public.inscrits where email = lower(moi.email);
  update public.avis set commentaire = null where eleve_id = moi.id;

  update public.profiles
  set nom = 'Compte supprimé', email = adresse_anonyme, allergies = '{}', regime = 'aucun', autre_allergie = '',
      supprime_le = now()
  where id = moi.id;

  -- Plus de connexion possible : e-mail remplacé, mot de passe effacé, sessions fermées
  update auth.users
  set email = adresse_anonyme, encrypted_password = '', raw_user_meta_data = '{}'::jsonb
  where id = moi.id;
  if to_regclass('auth.sessions') is not null then
    execute 'delete from auth.sessions where user_id = $1' using moi.id;
  end if;
  if to_regclass('auth.refresh_tokens') is not null then
    execute 'delete from auth.refresh_tokens where user_id = $1::text' using moi.id;
  end if;

  return jsonb_build_object('ok', true, 'message', 'Vos données personnelles ont été effacées.');
end;
$$;

revoke execute on function public.supprimer_mes_donnees() from public, anon;
grant  execute on function public.supprimer_mes_donnees() to authenticated;
