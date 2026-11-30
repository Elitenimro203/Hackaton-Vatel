-- =====================================================================
-- PATCH INSCRIPTION CONTRÔLÉE (30/11/2026) : l'établissement fournit la liste de ses élèves et employés.
-- Inscription contrôlée active : seul un e-mail de la liste peut créer un compte élève ou employé, et le tarif
-- (élève 1 000 F / employé 1 500 F) vient de la liste, plus de ce que la personne déclare. Les parents restent libres :
-- ils ne mangent pas et ne voient un enfant qu'avec le code créé sur son téléphone.
-- À coller tel quel dans Supabase > SQL Editor (relançable). Prérequis : patch_vente.sql.
-- =====================================================================

-- 1. LA LISTE
create table if not exists public.inscrits (
  email       text primary key check (email = lower(email) and position('@' in email) > 1),
  nom         text not null default '',
  type_usager text not null default 'eleve' check (type_usager in ('eleve', 'employe')),
  ajoute_le   timestamptz not null default now()
);
alter table public.inscrits enable row level security;
drop policy if exists inscrits_lecture_admin on public.inscrits;
create policy inscrits_lecture_admin on public.inscrits
  for select to authenticated using (public.mon_role() = 'admin');
revoke insert, update, delete on public.inscrits from anon, authenticated;

alter table public.reglages_etablissement add column if not exists inscription_controlee boolean not null default false;

-- 2. L'INSCRIPTION : le profil prend le nom et le tarif de la liste ; hors liste, refus si l'inscription est contrôlée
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
  inscrit record;
begin
  select * into inscrit from public.inscrits where email = lower(new.email);

  if found then
    insert into public.profiles (id, email, nom, role, type_usager)
    values (new.id, new.email, coalesce(nullif(trim(nom_saisi), ''), inscrit.nom), 'eleve', inscrit.type_usager)
    on conflict (id) do nothing;
    return new;
  end if;

  if role_demande is distinct from 'parent'
     and coalesce((select inscription_controlee from public.reglages_etablissement where id), false) then
    raise exception 'INSCRIPTION_HORS_LISTE : cette adresse n''est pas sur la liste de l''établissement.';
  end if;

  insert into public.profiles (id, email, nom, role, type_usager)
  values (
    new.id,
    new.email,
    nom_saisi,
    case when role_demande in ('eleve', 'parent') then role_demande else 'eleve' end,
    case when type_demande in ('eleve', 'employe') then type_demande else 'eleve' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 3. AJOUTER OU METTRE À JOUR DES INSCRITS (import CSV ou saisie). Les comptes déjà créés prennent le tarif de la liste.
-- p_lignes : [{"email": "...", "nom": "...", "type_usager": "eleve" | "employe"}, ...]
create or replace function public.enregistrer_inscrits(p_lignes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ligne jsonb;
  numero integer := 0;
  adresse text;
  type_lu text;
  enregistres integer := 0;
  rejetes jsonb := '[]'::jsonb;
  comptes integer := 0;
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  if jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) > 5000 then
    raise exception 'Liste invalide (5 000 lignes au plus).';
  end if;

  for ligne in select * from jsonb_array_elements(p_lignes) loop
    numero := numero + 1;
    adresse := lower(trim(coalesce(ligne ->> 'email', '')));
    type_lu := case lower(trim(coalesce(ligne ->> 'type_usager', 'eleve')))
                 when 'employe' then 'employe' when 'employé' then 'employe' when '' then 'eleve' when 'eleve' then 'eleve' when 'élève' then 'eleve'
               end;
    if adresse !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      rejetes := rejetes || jsonb_build_object('ligne', numero, 'raison', 'E-mail invalide');
      continue;
    end if;
    if type_lu is null then
      rejetes := rejetes || jsonb_build_object('ligne', numero, 'raison', 'Type inconnu (élève ou employé)');
      continue;
    end if;

    insert into public.inscrits (email, nom, type_usager)
    values (adresse, trim(coalesce(ligne ->> 'nom', '')), type_lu)
    on conflict (email) do update set
      nom = case when excluded.nom <> '' then excluded.nom else public.inscrits.nom end,
      type_usager = excluded.type_usager;
    enregistres := enregistres + 1;

    update public.profiles set type_usager = type_lu
    where lower(email) = adresse and role = 'eleve' and type_usager <> type_lu;
    if found then comptes := comptes + 1; end if;
  end loop;

  return jsonb_build_object('enregistres', enregistres, 'rejetes', rejetes, 'tarifs_corriges', comptes);
end;
$$;

create or replace function public.retirer_inscrit(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  delete from public.inscrits where email = lower(trim(p_email));
end;
$$;

create or replace function public.regler_inscription_controlee(p_actif boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  update public.reglages_etablissement set inscription_controlee = coalesce(p_actif, false), modifie_le = now() where id;
end;
$$;

-- 4. LE POINT POUR L'ADMIN : réglage, nombre d'inscrits, comptes élèves ou employés absents de la liste
create or replace function public.point_inscriptions()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administration.';
  end if;
  return jsonb_build_object(
    'controlee', coalesce((select inscription_controlee from public.reglages_etablissement where id), false),
    'inscrits', (select count(*) from public.inscrits),
    'hors_liste', coalesce((
      select jsonb_agg(jsonb_build_object('nom', p.nom, 'email', p.email, 'type_usager', p.type_usager) order by p.nom)
      from (
        select nom, email, type_usager from public.profiles
        where role = 'eleve'
          and email not like '%@demo.cantijuste.ci'
          and lower(email) not in (select email from public.inscrits)
        order by nom
        limit 50
      ) p
    ), '[]'::jsonb),
    'nombre_hors_liste', (
      select count(*) from public.profiles
      where role = 'eleve' and email not like '%@demo.cantijuste.ci'
        and lower(email) not in (select email from public.inscrits)
    )
  );
end;
$$;

revoke execute on function public.enregistrer_inscrits(jsonb)            from public, anon;
revoke execute on function public.retirer_inscrit(text)                  from public, anon;
revoke execute on function public.regler_inscription_controlee(boolean)  from public, anon;
revoke execute on function public.point_inscriptions()                   from public, anon;
grant  execute on function public.enregistrer_inscrits(jsonb)            to authenticated;
grant  execute on function public.retirer_inscrit(text)                  to authenticated;
grant  execute on function public.regler_inscription_controlee(boolean)  to authenticated;
grant  execute on function public.point_inscriptions()                   to authenticated;
