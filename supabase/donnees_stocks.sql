-- CantiJuste : données de DÉMONSTRATION du module Stocks. Relançable sans doublons (Supabase > SQL Editor).
-- À lancer APRÈS patch_stocks.sql et donnees_demo.sql.
-- 10 ingrédients ivoiriens et la recette (quantité par repas) de chacun des plats de démo, appliquée à tous les menus
-- qui portent ce plat. Pour que la démo montre l'alerte : la pâte d'arachide est sous son seuil (stock bas) et le thon ne
-- couvre pas le prochain service (rupture). Relancer remet ces 10 stocks à leur état de départ.

insert into public.ingredients (nom, unite, quantite, seuil) values
  ('Attiéké',            'kg',    120,  40),
  ('Riz',                'kg',     80,  30),
  ('Poisson braisé',     'kg',     60,  25),
  ('Poulet',             'kg',     70,  30),
  ('Thon',               'kg',      1.5, 5),
  ('Banane plantain',    'pièce', 150,  60),
  ('Huile rouge',        'L',      40,  10),
  ('Pâte d''arachide',   'kg',      6,  10),
  ('Tomate',             'kg',     30,  10),
  ('Piment',             'kg',      5,   1)
on conflict (nom) do update set unite = excluded.unite, quantite = excluded.quantite, seuil = excluded.seuil;

with recettes (plat, ingredient, quantite_par_repas) as (
  values
    ('Garba du marché',           'Attiéké',          0.200),
    ('Garba du marché',           'Thon',             0.100),
    ('Garba du marché',           'Tomate',           0.030),
    ('Garba du marché',           'Piment',           0.005),
    ('Garba du marché',           'Huile rouge',      0.020),
    ('Riz sauce arachide',     'Riz',              0.150),
    ('Riz sauce arachide',     'Pâte d''arachide', 0.040),
    ('Riz sauce arachide',     'Poulet',           0.100),
    ('Riz sauce arachide',     'Tomate',           0.040),
    ('Riz sauce arachide',     'Huile rouge',      0.020),
    ('Attiéké poisson braisé', 'Attiéké',          0.200),
    ('Attiéké poisson braisé', 'Poisson braisé',   0.200),
    ('Attiéké poisson braisé', 'Tomate',           0.040),
    ('Attiéké poisson braisé', 'Piment',           0.005),
    ('Attiéké poisson braisé', 'Huile rouge',      0.010),
    ('Kédjénou de poulet',     'Poulet',           0.250),
    ('Kédjénou de poulet',     'Tomate',           0.050),
    ('Kédjénou de poulet',     'Piment',           0.005),
    ('Kédjénou de poulet',     'Banane plantain',  0.500),
    ('Kédjénou de poulet',     'Huile rouge',      0.020),
    ('Alloco omelette',        'Banane plantain',  0.300),
    ('Alloco omelette',        'Huile rouge',      0.030),
    ('Alloco omelette',        'Piment',           0.003),
    ('Riz gras au bœuf',       'Riz',              0.150),
    ('Riz gras au bœuf',       'Tomate',           0.050),
    ('Riz gras au bœuf',       'Huile rouge',      0.020),
    ('Foutou sauce graine',    'Banane plantain',  0.400),
    ('Foutou sauce graine',    'Huile rouge',      0.030),
    ('Foutou sauce graine',    'Piment',           0.005),
    ('Placali sauce gombo',    'Poisson braisé',   0.100),
    ('Placali sauce gombo',    'Piment',           0.005),
    ('Haricots rouges et riz blanc', 'Riz',        0.120),
    ('Haricots rouges et riz blanc', 'Tomate',     0.030),
    ('Spaghetti à la viande',  'Tomate',           0.040),
    ('Spaghetti à la viande',  'Huile rouge',      0.010)
)
insert into public.ingredients_par_menu (menu_id, ingredient_id, quantite_par_repas)
select m.id, i.id, r.quantite_par_repas
from recettes r
join public.menus m on m.plat = r.plat
join public.ingredients i on i.nom = r.ingredient
on conflict (menu_id, ingredient_id) do update set quantite_par_repas = excluded.quantite_par_repas;

-- Vérification : les 2 ingrédients à surveiller (le thon en rupture, la pâte d'arachide sous le seuil)
select nom, quantite, unite, seuil from public.ingredients where quantite < seuil order by nom;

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
