-- CantiJuste : données de démonstration, 4 plats au choix chaque jour ouvré de la semaine en cours et de la suivante
-- (dates calculées le jour où le script est lancé : la démo n'expire jamais).
-- À lancer après schema.sql (section 14 : plusieurs plats par jour). Relançable : un plat déjà saisi ce jour-là est mis à jour.
-- Chaque plat a sa photo dans public/photos/ (les 6 derniers plats : images générées par IA, voir le README).

-- =====================================================================
-- 1. LA CARTE : les plats que la cantine sait faire
-- =====================================================================
with carte (code, plat, allergenes, contenu, photo_url, plat_alternatif, photo_alternative, allergenes_alternatif) as (
  values
    ('garba',     'Garba maison',                '{poisson}'::text[],  '{}'::text[],       '/photos/garba-maison.jpg',           'Kédjénou de poulet',     '/photos/kedjenou-poulet.jpg',        '{}'::text[]),
    ('arachide',  'Riz sauce arachide',          '{arachide}'::text[], '{viande}'::text[], '/photos/riz-sauce-arachide.jpg',     'Attiéké poisson braisé', '/photos/attieke-poisson-braise.jpg', '{poisson}'::text[]),
    ('attieke',   'Attiéké poisson braisé',      '{poisson}'::text[],  '{}'::text[],       '/photos/attieke-poisson-braise.jpg', 'Kédjénou de poulet',     '/photos/kedjenou-poulet.jpg',        '{}'::text[]),
    ('kedjenou',  'Kédjénou de poulet',          '{}'::text[],         '{viande}'::text[], '/photos/kedjenou-poulet.jpg',        'Garba maison',           '/photos/garba-maison.jpg',           '{poisson}'::text[]),
    ('piment',    'Garba au piment doux',        '{poisson}'::text[],  '{}'::text[],       '/photos/garba-piment-doux.jpg',      'Kédjénou de poulet',     '/photos/kedjenou-poulet.jpg',        '{}'::text[]),
    ('alloco',    'Alloco omelette',             '{oeuf}'::text[],     '{}'::text[],       '/photos/alloco-omelette.jpg',        '',                       null,                                 '{}'::text[]),
    ('rizgras',   'Riz gras au bœuf',            '{}'::text[],         '{viande}'::text[], '/photos/riz-gras-boeuf.jpg',         '',                       null,                                 '{}'::text[]),
    ('foutou',    'Foutou sauce graine',         '{poisson}'::text[],  '{viande}'::text[], '/photos/foutou-sauce-graine.jpg',    '',                       null,                                 '{}'::text[]),
    ('placali',   'Placali sauce gombo',         '{poisson}'::text[],  '{}'::text[],       '/photos/placali-sauce-gombo.jpg',    '',                       null,                                 '{}'::text[]),
    ('haricots',  'Haricots rouges et riz blanc', '{}'::text[],        '{}'::text[],       '/photos/haricots-rouges-riz.jpg',    '',                       null,                                 '{}'::text[]),
    ('spaghetti', 'Spaghetti à la viande',       '{gluten}'::text[],   '{viande}'::text[], '/photos/spaghetti-viande.jpg',       '',                       null,                                 '{}'::text[])
),

-- =====================================================================
-- 2. LA SEMAINE : la formule du jour (entrée, dessert, boisson) et ses 4 plats au choix
-- =====================================================================
-- decalage = nombre de jours après le lundi de la semaine en cours
jours (decalage, entree, dessert, boisson, plats) as (
  values
    (0 , 'Salade de tomates', 'Ananas frais', 'Bissap',            array['garba', 'kedjenou', 'alloco', 'haricots']),
    (1 , 'Concombre',         'Banane',       'Jus de gingembre',  array['arachide', 'attieke', 'rizgras', 'haricots']),
    (2 , 'Carottes râpées',   'Papaye',       'Bissap',            array['attieke', 'kedjenou', 'spaghetti', 'alloco']),
    (3 , 'Avocat',            'Mangue',       'Jus de baobab',     array['kedjenou', 'piment', 'arachide', 'placali']),
    (4 , 'Chou',              'Orange',       'Jus de gingembre',  array['piment', 'attieke', 'kedjenou', 'alloco']),
    (7 , 'Salade de tomates', 'Ananas frais', 'Bissap',            array['garba', 'arachide', 'foutou', 'haricots']),
    (8 , 'Concombre',         'Banane',       'Jus de baobab',     array['kedjenou', 'attieke', 'rizgras', 'alloco']),
    (9 , 'Carottes râpées',   'Papaye',       'Jus de gingembre',  array['arachide', 'piment', 'spaghetti', 'haricots']),
    (10, 'Avocat',            'Mangue',       'Bissap',            array['attieke', 'garba', 'kedjenou', 'placali']),
    (11, 'Chou',              'Orange',       'Jus de baobab',     array['piment', 'kedjenou', 'arachide', 'alloco'])
)
insert into public.menus (jour, entree, plat, dessert, boisson, allergenes, contenu, prix, prix_employe, photo_url,
                          plat_alternatif, photo_alternative, allergenes_alternatif, contenu_alternatif, retire)
select date_trunc('week', (now() at time zone 'Africa/Abidjan')::date)::date + j.decalage, j.entree, c.plat, j.dessert, j.boisson, c.allergenes, c.contenu, 1000, 1500, c.photo_url,
       c.plat_alternatif, c.photo_alternative, c.allergenes_alternatif,
       case when c.plat_alternatif = 'Kédjénou de poulet' then '{viande}'::text[] else '{}'::text[] end,
       false
from jours j
cross join lateral unnest(j.plats) with ordinality as choix(code, rang)
join carte c on c.code = choix.code
order by j.decalage, choix.rang
on conflict (jour, plat) do update set
  entree = excluded.entree,
  dessert = excluded.dessert,
  boisson = excluded.boisson,
  allergenes = excluded.allergenes,
  contenu = excluded.contenu,
  photo_url = excluded.photo_url,
  plat_alternatif = excluded.plat_alternatif,
  photo_alternative = excluded.photo_alternative,
  allergenes_alternatif = excluded.allergenes_alternatif,
  contenu_alternatif = excluded.contenu_alternatif,
  retire = false;

-- =====================================================================
-- 3. LES CONVIVES DE DÉMONSTRATION À VENIR : répartis entre les plats du jour (au lieu d'un seul plat)
-- Seulement les comptes fictifs (convive.. et histo..), jamais un vrai compte. Même tirage à chaque relance.
-- =====================================================================
with a_repartir as (
  select r.id, choix.id as nouveau_menu
  from public.reservations r
  join public.profiles p on p.id = r.eleve_id
  cross join lateral (
    select m.id
    from public.menus m
    where m.jour = r.jour and not m.retire
    order by m.id
    offset abs(hashtext('choix-' || r.id)) % (select count(*) from public.menus m2 where m2.jour = r.jour and not m2.retire)
    limit 1
  ) choix
  where (p.email like 'convive__@demo.cantijuste.ci' or p.email like 'histo___@demo.cantijuste.ci')
    and r.jour >= (now() at time zone 'Africa/Abidjan')::date
    and r.statut <> 'annulee'
    and r.menu_id <> choix.id
)
update public.reservations r
set menu_id = a_repartir.nouveau_menu, alternative = false
from a_repartir
where r.id = a_repartir.id;

-- Vérification : 4 plats par jour
select jour, count(*) as plats, string_agg(plat, ' · ' order by id) as au_choix
from public.menus
where jour between date_trunc('week', (now() at time zone 'Africa/Abidjan')::date)::date
              and date_trunc('week', (now() at time zone 'Africa/Abidjan')::date)::date + 11
  and not retire
group by jour
order by jour;
