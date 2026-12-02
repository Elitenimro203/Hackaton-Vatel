-- CantiJuste : stocks complets (créer un produit, fournisseurs, livraisons rattachées, inventaire de contrôle). Relançable sans erreur (Supabase > SQL Editor).
-- Cycle d'un produit : création avec sa réserve de départ (premier inventaire) → livraisons d'un fournisseur → sortie à chaque repas servi → inventaire de contrôle (écart + motif).

-- =====================================================================
-- 1. Fournisseurs
-- =====================================================================
create table if not exists public.fournisseurs (
  id         bigint generated always as identity primary key,
  nom        text not null unique check (char_length(trim(nom)) between 2 and 80),
  telephone  text check (telephone is null or char_length(telephone) <= 30),
  passage    text check (passage is null or char_length(passage) <= 80),
  cree_le    timestamptz not null default now()
);

alter table public.fournisseurs enable row level security;

drop policy if exists fournisseurs_lecture_admin on public.fournisseurs;
create policy fournisseurs_lecture_admin on public.fournisseurs
  for select to authenticated
  using (public.mon_role() = 'admin');

revoke insert, update, delete on public.fournisseurs from authenticated, anon;

-- =====================================================================
-- 2. Produits : fournisseur habituel et dernier prix payé (sert à chiffrer les écarts d'inventaire)
-- =====================================================================
alter table public.ingredients add column if not exists fournisseur_id bigint references public.fournisseurs (id) on delete set null;
alter table public.ingredients add column if not exists prix_unitaire integer check (prix_unitaire is null or prix_unitaire between 0 and 10000000);

-- =====================================================================
-- 3. Livraisons (une livraison = un fournisseur, plusieurs lignes) et inventaires
-- =====================================================================
create table if not exists public.livraisons (
  id             bigint generated always as identity primary key,
  fournisseur_id bigint references public.fournisseurs (id) on delete set null,
  recue_le       date not null default (now() at time zone 'Africa/Abidjan')::date,
  montant        integer check (montant is null or montant between 0 and 100000000),
  cree_par       uuid references auth.users (id) on delete set null,
  cree_le        timestamptz not null default now()
);

create index if not exists livraisons_par_date on public.livraisons (recue_le desc, id desc);

create table if not exists public.inventaires (
  id           bigint generated always as identity primary key,
  ecart_valeur integer not null default 0,
  produits     integer not null default 0,
  ecarts       integer not null default 0,
  cree_par     uuid references auth.users (id) on delete set null,
  cree_le      timestamptz not null default now()
);

alter table public.mouvements_stock add column if not exists livraison_id bigint references public.livraisons (id) on delete set null;
alter table public.mouvements_stock add column if not exists inventaire_id bigint references public.inventaires (id) on delete set null;

alter table public.livraisons enable row level security;
alter table public.inventaires enable row level security;

drop policy if exists livraisons_lecture_admin on public.livraisons;
create policy livraisons_lecture_admin on public.livraisons
  for select to authenticated
  using (public.mon_role() = 'admin');

drop policy if exists inventaires_lecture_admin on public.inventaires;
create policy inventaires_lecture_admin on public.inventaires
  for select to authenticated
  using (public.mon_role() = 'admin');

revoke insert, update, delete on public.livraisons, public.inventaires from authenticated, anon;

-- Les produits ne s'écrivent plus en direct depuis l'appli : lecture admin, écriture par les fonctions ci-dessous
drop policy if exists ingredients_admin on public.ingredients;
drop policy if exists ingredients_lecture_admin on public.ingredients;
create policy ingredients_lecture_admin on public.ingredients
  for select to authenticated
  using (public.mon_role() = 'admin');

revoke insert, update, delete on public.ingredients from authenticated, anon;

-- =====================================================================
-- 4. Fonctions (admin) : chacune renvoie { ok, message, ... } en JSON
-- =====================================================================

-- Crée ou modifie un fournisseur (p_id vide = nouveau)
create or replace function public.enregistrer_fournisseur(p_id bigint, p_nom text, p_telephone text, p_passage text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  nom_propre text := trim(coalesce(p_nom, ''));
  identifiant bigint;
begin
  if public.mon_role() is distinct from 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Réservé à la direction.');
  end if;
  if char_length(nom_propre) < 2 or char_length(nom_propre) > 80 then
    return jsonb_build_object('ok', false, 'message', 'Le nom du fournisseur doit faire entre 2 et 80 caractères.');
  end if;
  if exists (select 1 from public.fournisseurs f where lower(f.nom) = lower(nom_propre) and f.id is distinct from p_id) then
    return jsonb_build_object('ok', false, 'message', 'Ce fournisseur existe déjà.');
  end if;

  if p_id is null then
    insert into public.fournisseurs (nom, telephone, passage)
    values (nom_propre, nullif(trim(left(coalesce(p_telephone, ''), 30)), ''), nullif(trim(left(coalesce(p_passage, ''), 80)), ''))
    returning id into identifiant;
  else
    update public.fournisseurs
    set nom = nom_propre,
        telephone = nullif(trim(left(coalesce(p_telephone, ''), 30)), ''),
        passage = nullif(trim(left(coalesce(p_passage, ''), 80)), '')
    where id = p_id
    returning id into identifiant;
    if identifiant is null then
      return jsonb_build_object('ok', false, 'message', 'Fournisseur introuvable.');
    end if;
  end if;

  return jsonb_build_object('ok', true, 'id', identifiant, 'message', 'Fournisseur enregistré.');
end;
$$;

-- Crée un produit avec sa réserve de départ (comptée comme premier inventaire)
create or replace function public.creer_produit(p_nom text, p_unite text, p_seuil numeric, p_quantite numeric, p_fournisseur_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  nom_propre text := trim(coalesce(p_nom, ''));
  identifiant bigint;
begin
  if public.mon_role() is distinct from 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Réservé à la direction.');
  end if;
  if char_length(nom_propre) < 2 or char_length(nom_propre) > 60 then
    return jsonb_build_object('ok', false, 'message', 'Le nom du produit doit faire entre 2 et 60 caractères.');
  end if;
  if p_unite not in ('kg', 'L', 'pièce') then
    return jsonb_build_object('ok', false, 'message', 'Choisissez une unité : kg, L ou pièce.');
  end if;
  if p_seuil is null or p_seuil < 0 or p_seuil > 100000 or p_quantite is null or p_quantite < 0 or p_quantite > 100000 then
    return jsonb_build_object('ok', false, 'message', 'Les quantités doivent être entre 0 et 100 000.');
  end if;
  if exists (select 1 from public.ingredients i where lower(i.nom) = lower(nom_propre)) then
    return jsonb_build_object('ok', false, 'message', 'Ce produit existe déjà.');
  end if;
  if p_fournisseur_id is not null and not exists (select 1 from public.fournisseurs f where f.id = p_fournisseur_id) then
    return jsonb_build_object('ok', false, 'message', 'Fournisseur introuvable.');
  end if;

  insert into public.ingredients (nom, unite, quantite, seuil, fournisseur_id)
  values (nom_propre, p_unite, p_quantite, p_seuil, p_fournisseur_id)
  returning id into identifiant;

  if p_quantite > 0 then
    insert into public.mouvements_stock (ingredient_id, quantite, motif)
    values (identifiant, p_quantite, 'Premier inventaire');
  end if;

  return jsonb_build_object('ok', true, 'id', identifiant, 'message', 'Produit créé.');
end;
$$;

-- Modifie le seuil d'alerte et le fournisseur habituel d'un produit (la quantité ne bouge que par livraison, repas ou inventaire)
create or replace function public.modifier_produit(p_id bigint, p_seuil numeric, p_fournisseur_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.mon_role() is distinct from 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Réservé à la direction.');
  end if;
  if p_seuil is null or p_seuil < 0 or p_seuil > 100000 then
    return jsonb_build_object('ok', false, 'message', 'Le seuil doit être entre 0 et 100 000.');
  end if;
  if p_fournisseur_id is not null and not exists (select 1 from public.fournisseurs f where f.id = p_fournisseur_id) then
    return jsonb_build_object('ok', false, 'message', 'Fournisseur introuvable.');
  end if;

  update public.ingredients set seuil = p_seuil, fournisseur_id = p_fournisseur_id where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Produit introuvable.');
  end if;
  return jsonb_build_object('ok', true, 'message', 'Produit modifié.');
end;
$$;

-- Enregistre une livraison d'un fournisseur : p_lignes = [{ "ingredient_id": 3, "quantite": 20, "prix_unitaire": 2500 }, ...]
-- Le stock de chaque produit monte ; un prix saisi devient le prix de référence du produit.
create or replace function public.enregistrer_livraison(p_fournisseur_id bigint, p_lignes jsonb, p_montant integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ligne jsonb;
  identifiant bigint;
  produit bigint;
  quantite_recue numeric;
  prix integer;
  nombre integer := 0;
begin
  if public.mon_role() is distinct from 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Réservé à la direction.');
  end if;
  if p_fournisseur_id is not null and not exists (select 1 from public.fournisseurs f where f.id = p_fournisseur_id) then
    return jsonb_build_object('ok', false, 'message', 'Fournisseur introuvable.');
  end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) = 0 or jsonb_array_length(p_lignes) > 50 then
    return jsonb_build_object('ok', false, 'message', 'Ajoutez au moins un produit à la livraison.');
  end if;
  if p_montant is not null and (p_montant < 0 or p_montant > 100000000) then
    return jsonb_build_object('ok', false, 'message', 'Le montant de la facture n''est pas valable.');
  end if;

  -- Contrôle de toutes les lignes avant d'écrire quoi que ce soit
  for ligne in select * from jsonb_array_elements(p_lignes) loop
    produit := (ligne ->> 'ingredient_id')::bigint;
    quantite_recue := (ligne ->> 'quantite')::numeric;
    if not exists (select 1 from public.ingredients i where i.id = produit) then
      return jsonb_build_object('ok', false, 'message', 'Un produit de la livraison est introuvable.');
    end if;
    if quantite_recue is null or quantite_recue <= 0 or quantite_recue > 100000 then
      return jsonb_build_object('ok', false, 'message', 'Chaque quantité livrée doit être entre 0 et 100 000.');
    end if;
  end loop;
  if (select count(distinct value ->> 'ingredient_id') from jsonb_array_elements(p_lignes)) <> jsonb_array_length(p_lignes) then
    return jsonb_build_object('ok', false, 'message', 'Un produit ne peut apparaître qu''une fois dans la livraison.');
  end if;

  insert into public.livraisons (fournisseur_id, montant, cree_par)
  values (p_fournisseur_id, p_montant, auth.uid())
  returning id into identifiant;

  for ligne in select * from jsonb_array_elements(p_lignes) loop
    produit := (ligne ->> 'ingredient_id')::bigint;
    quantite_recue := (ligne ->> 'quantite')::numeric;
    prix := nullif(ligne ->> 'prix_unitaire', '')::integer;

    update public.ingredients
    set quantite = quantite + quantite_recue,
        prix_unitaire = coalesce(case when prix between 0 and 10000000 then prix end, prix_unitaire)
    where id = produit;

    insert into public.mouvements_stock (ingredient_id, quantite, motif, livraison_id)
    values (produit, quantite_recue, 'Livraison', identifiant);
    nombre := nombre + 1;
  end loop;

  return jsonb_build_object('ok', true, 'id', identifiant, 'produits', nombre, 'message', 'Livraison enregistrée.');
end;
$$;

-- Inventaire de contrôle : p_lignes = [{ "ingredient_id": 3, "compte": 41, "motif": "Perte" }, ...]
-- Chaque écart corrige le stock et garde son motif ; la valeur de l'écart est chiffrée au dernier prix connu.
create or replace function public.enregistrer_inventaire(p_lignes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  ligne jsonb;
  identifiant bigint;
  produit record;
  compte numeric;
  ecart numeric;
  motif_ecart text;
  valeur integer := 0;
  nombre integer := 0;
  nombre_ecarts integer := 0;
begin
  if public.mon_role() is distinct from 'admin' then
    return jsonb_build_object('ok', false, 'message', 'Réservé à la direction.');
  end if;
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) = 0 then
    return jsonb_build_object('ok', false, 'message', 'Comptez au moins un produit.');
  end if;

  for ligne in select * from jsonb_array_elements(p_lignes) loop
    compte := (ligne ->> 'compte')::numeric;
    if compte is null or compte < 0 or compte > 100000 then
      return jsonb_build_object('ok', false, 'message', 'Chaque quantité comptée doit être entre 0 et 100 000.');
    end if;
    select i.quantite into produit from public.ingredients i where i.id = (ligne ->> 'ingredient_id')::bigint;
    if not found then
      return jsonb_build_object('ok', false, 'message', 'Un produit de l''inventaire est introuvable.');
    end if;
    if compte <> produit.quantite and coalesce(ligne ->> 'motif', '') not in ('Perte', 'Casse', 'Abîmé', 'Erreur de saisie', 'Autre') then
      return jsonb_build_object('ok', false, 'message', 'Donnez un motif pour chaque écart.');
    end if;
  end loop;

  insert into public.inventaires (cree_par) values (auth.uid()) returning id into identifiant;

  for ligne in select * from jsonb_array_elements(p_lignes) loop
    compte := (ligne ->> 'compte')::numeric;
    select i.id, i.quantite, i.prix_unitaire into produit
    from public.ingredients i where i.id = (ligne ->> 'ingredient_id')::bigint
    for update;
    ecart := compte - produit.quantite;
    nombre := nombre + 1;

    if ecart <> 0 then
      motif_ecart := ligne ->> 'motif';
      update public.ingredients set quantite = compte where id = produit.id;
      insert into public.mouvements_stock (ingredient_id, quantite, motif, inventaire_id)
      values (produit.id, ecart, 'Inventaire : ' || motif_ecart, identifiant);
      valeur := valeur + round(ecart * coalesce(produit.prix_unitaire, 0))::integer;
      nombre_ecarts := nombre_ecarts + 1;
    end if;
  end loop;

  update public.inventaires set ecart_valeur = valeur, produits = nombre, ecarts = nombre_ecarts where id = identifiant;

  return jsonb_build_object('ok', true, 'id', identifiant, 'ecarts', nombre_ecarts, 'valeur', valeur, 'message', 'Inventaire enregistré.');
end;
$$;

revoke execute on function public.enregistrer_fournisseur(bigint, text, text, text) from anon;
revoke execute on function public.creer_produit(text, text, numeric, numeric, bigint) from anon;
revoke execute on function public.modifier_produit(bigint, numeric, bigint) from anon;
revoke execute on function public.enregistrer_livraison(bigint, jsonb, integer) from anon;
revoke execute on function public.enregistrer_inventaire(jsonb) from anon;

-- =====================================================================
-- 5. Démo : trois fournisseurs, rattachés aux produits de démonstration qui n'en ont pas encore, et un prix de référence
-- =====================================================================
insert into public.fournisseurs (nom, telephone, passage) values
  ('Marché de Treichville', '07 08 12 34 56', 'Lundi, mercredi, vendredi'),
  ('Grossiste Adjamé', '05 05 22 11 00', 'Mardi'),
  ('Pêcherie de Vridi', '01 02 03 04 05', 'Tous les matins')
on conflict (nom) do nothing;

update public.ingredients i
set fournisseur_id = f.id
from public.fournisseurs f
where i.fournisseur_id is null
  and f.nom = case
    when i.nom ilike any (array['%poisson%', '%thon%', '%crevette%']) then 'Pêcherie de Vridi'
    when i.nom ilike any (array['%riz%', '%huile%', '%semoule%', '%attiéké%', '%arachide%', '%farine%', '%sucre%']) then 'Grossiste Adjamé'
    else 'Marché de Treichville'
  end;

update public.ingredients
set prix_unitaire = case
    when unite = 'kg' then 1500
    when unite = 'L' then 1800
    else 250
  end
where prix_unitaire is null;
