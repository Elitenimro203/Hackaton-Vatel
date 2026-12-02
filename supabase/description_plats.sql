-- CantiJuste : une phrase de description par plat, saisie par la direction et affichée sur la fiche du plat.
-- À coller une fois dans Supabase > SQL Editor. Relançable sans erreur.

-- 1. La colonne (facultative, 180 caractères au plus)
alter table public.menus add column if not exists description text;
alter table public.menus drop constraint if exists menus_description_longueur;
alter table public.menus add constraint menus_description_longueur check (description is null or char_length(description) <= 180);

-- 2. Dupliquer un plat garde sa description
create or replace function public.dupliquer_menu(p_menu_id bigint, p_jour date)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  nouvel_id bigint;
begin
  if public.mon_role() is distinct from 'admin' then
    return 'Réservé à l''administrateur.';
  end if;
  if p_jour is null then
    return 'Choisissez la date du nouveau menu.';
  end if;
  if p_jour < (now() at time zone 'Africa/Abidjan')::date then
    return 'Choisissez aujourd''hui ou un jour à venir.';
  end if;
  if exists (
    select 1 from public.menus copie, public.menus source
    where source.id = p_menu_id and copie.jour = p_jour and copie.plat = source.plat
  ) then
    return 'Ce plat est déjà au menu ce jour-là.';
  end if;

  insert into public.menus (
    jour, entree, plat, description, dessert, boisson, allergenes, prix, prix_employe, photo_url,
    plat_alternatif, photo_alternative, allergenes_alternatif, contenu, contenu_alternatif
  )
  select
    p_jour, entree, plat, description, dessert, boisson, allergenes, prix, prix_employe, photo_url,
    plat_alternatif, photo_alternative, allergenes_alternatif, contenu, contenu_alternatif
  from public.menus where id = p_menu_id
  returning id into nouvel_id;

  if nouvel_id is null then
    return 'Ce menu n''existe plus.';
  end if;

  insert into public.ingredients_par_menu (menu_id, ingredient_id, quantite_par_repas)
  select nouvel_id, ingredient_id, quantite_par_repas from public.ingredients_par_menu where menu_id = p_menu_id;

  return 'ok';
exception
  when unique_violation then
    return 'Ce plat est déjà au menu ce jour-là.';
end;
$$;

revoke execute on function public.dupliquer_menu(bigint, date) from public, anon;
grant  execute on function public.dupliquer_menu(bigint, date) to authenticated;

-- 3. Les descriptions des plats de démonstration (seulement là où la direction n'a rien écrit)
update public.menus m
set description = d.texte
from (values
  ('Alloco omelette',             'Bananes plantains mûres dorées à la poêle, omelette moelleuse aux oignons et piment doux.'),
  ('Attiéké poisson braisé',      'Poisson entier braisé au feu de bois, attiéké vapeur, tomates, oignons et piment frais.'),
  ('Foutou sauce graine',         'Foutou banane pilé minute, sauce graine mijotée longuement, viande tendre et poisson fumé.'),
  ('Garba du marché',             'Attiéké et thon frit croustillant comme au maquis, relevé d''oignons crus et de piment.'),
  ('Haricots rouges et riz blanc','Haricots rouges fondants mijotés à la tomate, riz blanc parfumé : une assiette de réconfort.'),
  ('Kédjénou de poulet',          'Poulet fermier cuit lentement à l''étouffée, dans son jus d''aubergines, de tomates et de piment.'),
  ('Placali sauce gombo',         'Placali souple, sauce gombo onctueuse au poisson fumé, recette de la lagune.'),
  ('Riz gras au bœuf',            'Riz cuit dans un bouillon de tomate et d''épices, bœuf mijoté et légumes du marché.'),
  ('Riz sauce arachide',          'Sauce arachide veloutée, viande mijotée des heures, riz blanc parfumé.'),
  ('Spaghetti à la viande',       'Spaghetti al dente, sauce tomate à la viande hachée mijotée, une pointe de piment doux.')
) as d(plat, texte)
where m.plat = d.plat and m.description is null;
