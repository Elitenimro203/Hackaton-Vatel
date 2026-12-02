-- CantiJuste : une journée de démonstration toujours prête (base de DÉMO seulement, jamais chez un vrai client).
-- À coller une fois dans Supabase > SQL Editor, après schema.sql, donnees_demo.sql et historique_demo.sql. Relançable.
-- Ensuite, plus rien à faire : preparer_journee_demo() repasse toutes les heures les jours ouvrés (pg_cron).
--
-- Ce qu'elle fait, sans jamais toucher à un vrai compte :
--   1. menus : chaque jour ouvré des 3 prochaines semaines sans menu reprend ceux du même jour de la semaine d'avant ;
--   2. 4 dernières semaines : un jour sans réservation reçoit son service (environ 200 convives démo, 95 % servis),
--      un jour réservé mais jamais pointé au comptoir (moins de la moitié des tickets remis) est pointé avec la même règle ;
--   3. aujourd'hui : environ 200 réservations à retirer au comptoir, et le ticket CJ · 0812 de l'élève démo ;
--   4. jours suivants : une partie des réservations déjà faites (60 % demain, puis 35 %, 20 %, 10 %) ;
--   5. quelques avis sur les repas servis la veille, pour qu'Insights ait toujours des avis récents à analyser.
-- Tous les tirages dépendent du jour et du convive : relancer donne exactement le même résultat.

create or replace function public.preparer_journee_demo()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  aujourdhui  date := (now() at time zone 'Africa/Abidjan')::date;
  jour_cible  date;
  modele      date;
  eleve_demo  uuid;
  ajoutees    integer := 0;
  lignes      integer;
begin
  -- Garde-fou : uniquement sur une base qui contient les comptes de démonstration
  select id into eleve_demo from public.profiles where email = 'eleve.demo@cantijuste.ci';
  if eleve_demo is null or not exists (select 1 from public.profiles where email like 'histo___@demo.cantijuste.ci') then
    return 'Pas une base de démonstration : rien à faire.';
  end if;

  -- 1. Les menus des 3 prochaines semaines
  for jour_cible in
    select d::date from generate_series(aujourdhui, aujourdhui + 21, interval '1 day') d where extract(isodow from d) <= 5
  loop
    if not exists (select 1 from public.menus where jour = jour_cible and not retire) then
      select max(m.jour) into modele
      from public.menus m
      where m.jour < jour_cible and not m.retire and extract(isodow from m.jour) = extract(isodow from jour_cible);
      if modele is not null then
        insert into public.menus (jour, entree, plat, description, dessert, boisson, allergenes, prix, prix_employe, photo_url, contenu,
                                  plat_alternatif, photo_alternative, allergenes_alternatif, contenu_alternatif)
        select jour_cible, entree, plat, description, dessert, boisson, allergenes, prix, prix_employe, photo_url, contenu,
               plat_alternatif, photo_alternative, allergenes_alternatif, contenu_alternatif
        from public.menus
        where jour = modele and not retire
        order by id;
      end if;
    end if;
  end loop;

  -- 2. Les jours passés réservés mais jamais pointés : le comptoir démo a servi 95 % des repas.
  --    Un jour où le comptoir n'a pointé qu'une poignée de tickets (un essai pendant une démo) compte comme non pointé :
  --    sinon un seul ticket remis suffit à laisser 99 % des repas « non retirés » sur le Pilotage.
  update public.reservations r
  set statut = 'servie',
      servie_le = (r.jour + time '11:50' + make_interval(mins => abs(hashtext('heure-' || r.id)) % 70)) at time zone 'Africa/Abidjan'
  where r.jour >= aujourdhui - 28 and r.jour < aujourdhui
    and r.statut = 'reservee'
    and (
      select count(*) filter (where x.statut = 'servie') * 2 < count(*)
      from public.reservations x
      where x.jour = r.jour and x.statut <> 'annulee'
    )
    and abs(hashtext('absent-' || r.id)) % 100 >= 5;

  -- 2 bis, 3 et 4. Les réservations des convives démo, jour par jour (passé sans réservation, aujourd'hui, jours suivants)
  for jour_cible in
    select d::date from generate_series(aujourdhui - 28, aujourdhui + 6, interval '1 day') d where extract(isodow from d) <= 5
  loop
    continue when exists (
      select 1 from public.reservations r join public.profiles p on p.id = r.eleve_id
      where r.jour = jour_cible and p.email like 'histo___@demo.cantijuste.ci'
    );
    continue when not exists (select 1 from public.menus where jour = jour_cible and not retire);

    with plats as (
      select id, prix, prix_employe, row_number() over (order by id) - 1 as rang, count(*) over () as nombre
      from public.menus where jour = jour_cible and not retire
    ),
    objectif as (
      select
        (array[198, 188, 214, 204, 192])[extract(isodow from jour_cible)::integer] + abs(hashtext('volume-' || jour_cible)) % 17 - 8
          as nombre_du_jour,
        -- Part déjà réservée selon l'éloignement du jour (en jours ouvrés environ)
        case
          when jour_cible <= aujourdhui then 1.0
          when jour_cible - aujourdhui <= 1 then 0.60
          when jour_cible - aujourdhui <= 2 then 0.35
          when jour_cible - aujourdhui <= 4 then 0.20
          else 0.10
        end as part
    ),
    tirage as (
      select
        p.id as eleve_id,
        p.type_usager,
        row_number() over (order by md5(jour_cible || '-' || p.email)) as rang,
        abs(hashtext('plat-' || jour_cible || p.email)) as de_plat,
        abs(hashtext('absent-' || jour_cible || p.email)) % 100 as de_absence,
        abs(hashtext('heure-' || jour_cible || p.email)) % 7 as de_creneau
      from public.profiles p
      where p.email like 'histo___@demo.cantijuste.ci'
    )
    insert into public.reservations (eleve_id, menu_id, statut, code_retrait, montant, alternative, creneau, cree_le, servie_le)
    select
      t.eleve_id,
      pl.id,
      case when jour_cible < aujourdhui and t.de_absence >= 5 then 'servie' else 'reservee' end,
      (3000 + t.rang)::text,
      case when t.type_usager = 'employe' then pl.prix_employe else pl.prix end,
      false,
      time '11:50' + make_interval(mins => 10 * t.de_creneau),
      least(now(), (jour_cible - 1 + time '16:00' + make_interval(mins => t.de_plat % 120)) at time zone 'Africa/Abidjan'),
      case when jour_cible < aujourdhui and t.de_absence >= 5
           then (jour_cible + time '11:50' + make_interval(mins => 10 * t.de_creneau + t.de_plat % 9)) at time zone 'Africa/Abidjan' end
    from tirage t
    cross join objectif o
    join plats pl on pl.rang = t.de_plat % pl.nombre
    where t.rang <= round(o.nombre_du_jour * o.part)
    on conflict do nothing;

    get diagnostics lignes = row_count;
    ajoutees := ajoutees + lignes;
  end loop;

  -- 3 bis. Le ticket CJ · 0812 de l'élève démo pour aujourd'hui, sur un plat compatible avec son profil
  insert into public.reservations (eleve_id, menu_id, statut, code_retrait, montant, alternative, creneau)
  select eleve_demo, m.id, 'reservee', '0812', m.prix, false, time '12:00'
  from public.menus m
  cross join (select coalesce(allergies, '{}') as allergies from public.profiles where id = eleve_demo) e
  where m.jour = aujourdhui and not m.retire
  order by (m.allergenes && e.allergies), m.id
  limit 1
  on conflict do nothing;

  -- 5. Quelques avis sur les repas servis la veille (environ 1 sur 8, un tiers avec un commentaire)
  insert into public.avis (eleve_id, menu_id, plat, etoiles, commentaire, source, cree_le)
  select
    r.eleve_id,
    r.menu_id,
    case when r.alternative then m.plat_alternatif else m.plat end,
    (array[5, 5, 4, 4, 4, 3, 5, 4, 2, 4])[1 + abs(hashtext('note-' || r.id)) % 10],
    case abs(hashtext('avis-' || r.id)) % 9
      when 0 then 'Un régal, comme à la maison.'
      when 1 then 'Bon et chaud, service rapide.'
      when 2 then 'Portion un peu petite aujourd''hui.'
      when 3 then 'Un peu trop salé.'
      when 4 then 'Très bon, un peu plus de sauce svp.'
      when 5 then 'Trop d''attente à midi pile.'
    end,
    'appli',
    r.servie_le + interval '2 hours'
  from public.reservations r
  join public.menus m on m.id = r.menu_id
  join public.profiles p on p.id = r.eleve_id
  where p.email like 'histo___@demo.cantijuste.ci'
    and r.statut = 'servie'
    and r.jour = (select max(x.jour) from public.reservations x where x.jour < aujourdhui and x.statut = 'servie')
    and abs(hashtext('avis-' || r.id)) % 100 < 12
  on conflict (eleve_id, menu_id) where eleve_id is not null do nothing;

  return format('Journée de démo prête : %s réservations ajoutées.', ajoutees);
end;
$$;

revoke execute on function public.preparer_journee_demo() from public, anon, authenticated;

-- Toutes les heures, du lundi au vendredi (heure d'Abidjan = UTC) : la démo se répare toute seule
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('cantijuste-journee-demo', '5 * * * 1-5', 'select public.preparer_journee_demo()');

-- Et tout de suite, une première fois
select public.preparer_journee_demo();
