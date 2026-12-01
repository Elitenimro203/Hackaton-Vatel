-- CantiJuste : clôture du service (01/12). À coller dans Supabase > SQL Editor. Relançable.
-- Un jour où le comptoir n'a enregistré aucun repas servi n'est plus compté comme du gaspillage :
-- il sort des chiffres du Pilotage, du graphique et d'Insights, et le Pilotage le signale à part.
-- Copie des fonctions de schema.sql (même texte).

-- Un jour de service passé est « pointé » si le comptoir a enregistré au moins un repas servi ce jour-là.
-- Sinon (appli pas utilisée au comptoir, panne...), ses réservations non retirées ne sont pas comptées comme perdues.
create or replace function public.service_pointe(p_jour date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.reservations r
    join public.menus m on m.id = r.menu_id
    where m.jour = p_jour and r.statut = 'servie'
  );
$$;

revoke execute on function public.service_pointe(date) from public, anon, authenticated;

-- Le type de retour change (jours_non_pointes) : on supprime l'ancienne version avant de la recréer
drop function if exists public.chiffres_pilotage(date);
create or replace function public.chiffres_pilotage(p_jour date default null)
returns table (
  reserves_mois         integer,
  servis_mois           integer,
  taux_gaspillage       numeric,
  taux_mois_precedent   numeric,
  evolution_pertes      numeric,
  repas_evites          integer,
  prix_moyen            integer,
  fcfa_evites           integer,
  surplus_sans_resa     integer,
  jour_a_preparer       date,
  repas_a_preparer      integer,
  jours_non_pointes     date[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  aujourdhui    date := coalesce(p_jour, (now() at time zone 'Africa/Abidjan')::date);
  debut_mois    date := date_trunc('month', aujourdhui)::date;
  debut_avant   date := (date_trunc('month', aujourdhui) - interval '1 month')::date;
  surplus       numeric := 0.15;
  prochain_jour date := aujourdhui + 1;
  r_mois integer; s_mois integer; r_avant integer; s_avant integer; prix integer;
  taux numeric; taux_avant numeric; evites integer;
begin
  if public.mon_role() is distinct from 'admin' then
    return;
  end if;

  -- Ce mois-ci, jusqu'à hier
  select count(*)::integer, count(*) filter (where r.statut = 'servie')::integer, round(avg(r.montant))::integer
  into r_mois, s_mois, prix
  from public.reservations r
  join public.menus m on m.id = r.menu_id
  where m.jour >= debut_mois and m.jour < aujourdhui and r.statut <> 'annulee'
    and public.service_pointe(m.jour);

  -- Le mois précédent, en entier
  select count(*)::integer, count(*) filter (where r.statut = 'servie')::integer
  into r_avant, s_avant
  from public.reservations r
  join public.menus m on m.id = r.menu_id
  where m.jour >= debut_avant and m.jour < debut_mois and r.statut <> 'annulee'
    and public.service_pointe(m.jour);

  taux := case when r_mois > 0 then round(100.0 * (r_mois - s_mois) / r_mois, 1) end;
  taux_avant := case when r_avant > 0 then round(100.0 * (r_avant - s_avant) / r_avant, 1) end;
  evites := greatest(0, round(surplus * s_mois - (r_mois - s_mois)))::integer;
  prix := coalesce(prix, 1000);

  -- Prochain jour ouvré (le samedi et le dimanche, on passe au lundi)
  while extract(isodow from prochain_jour) > 5 loop
    prochain_jour := prochain_jour + 1;
  end loop;

  return query
  select
    r_mois,
    s_mois,
    taux,
    taux_avant,
    case when taux_avant > 0 then round(100.0 * (taux - taux_avant) / taux_avant) end,
    evites,
    prix,
    evites * prix,
    (surplus * 100)::integer,
    prochain_jour,
    (select p.conseille from public.prevision_du_jour(prochain_jour) p),
    -- Jours des 4 dernières semaines réservés mais jamais pointés au comptoir
    (select coalesce(array_agg(distinct r.jour order by r.jour), '{}')
     from public.reservations r
     where r.jour >= aujourdhui - 28 and r.jour < aujourdhui and r.statut <> 'annulee'
       and not public.service_pointe(r.jour));
end;
$$;

-- =====================================================================
-- Admin : repas réservés et servis par jour de service, sur les 4 dernières semaines (avant aujourd'hui).
-- « pointe » dit si le comptoir a enregistré ce service (sinon le jour est montré à part, pas comme du gaspillage).
-- =====================================================================
drop function if exists public.historique_service(date, integer);
create or replace function public.historique_service(p_jour date default null, p_semaines integer default 4)
returns table (jour date, reserves integer, servis integer, pointe boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  aujourdhui date := coalesce(p_jour, (now() at time zone 'Africa/Abidjan')::date);
begin
  if public.mon_role() is distinct from 'admin' then
    return;
  end if;

  return query
  select
    m.jour,
    count(r.id)::integer,
    count(r.id) filter (where r.statut = 'servie')::integer,
    count(r.id) filter (where r.statut = 'servie') > 0
  from public.menus m
  left join public.reservations r on r.menu_id = m.id and r.statut <> 'annulee'
  where m.jour >= aujourdhui - 7 * least(greatest(p_semaines, 1), 12)
    and m.jour < aujourdhui
    and extract(isodow from m.jour) <= 5
  group by m.jour
  order by m.jour;
end;
$$;

create or replace function public.stats_insights(p_debut date, p_fin date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  duree         integer;
  debut_prec    date;
  fin_prec      date;
  resultat      jsonb;
begin
  if public.mon_role() is distinct from 'admin' then
    raise exception 'Réservé à l''administrateur.';
  end if;
  if p_debut is null or p_fin is null or p_fin < p_debut then
    raise exception 'Période invalide.';
  end if;
  duree := p_fin - p_debut + 1;
  fin_prec := p_debut - 1;
  debut_prec := p_debut - duree;

  with
  compte as (
    select c.id, c.avis_id, c.theme, c.sentiment, c.statut, c.source, c.extrait, c.confiance, a.cree_le::date as jour, a.plat, a.etoiles
    from public.codages c
    join public.avis a on a.id = c.avis_id
    where c.statut in ('auto', 'valide', 'corrige')
  ),
  par_theme as (
    select t.code, t.libelle,
      count(distinct x.avis_id) filter (where x.jour between p_debut and p_fin) as avis,
      count(*) filter (where x.jour between p_debut and p_fin and x.sentiment = 'positif') as positif,
      count(*) filter (where x.jour between p_debut and p_fin and x.sentiment = 'neutre')  as neutre,
      count(*) filter (where x.jour between p_debut and p_fin and x.sentiment = 'negatif') as negatif,
      count(*) filter (where x.jour between debut_prec and fin_prec and x.sentiment = 'negatif') as negatif_prec,
      count(distinct x.avis_id) filter (where x.jour between debut_prec and fin_prec) as avis_prec
    from public.themes t
    left join compte x on x.theme = t.code
    group by t.code, t.libelle
  ),
  themes_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'code', p.code,
      'libelle', p.libelle,
      'avis', p.avis,
      'positif', p.positif,
      'neutre', p.neutre,
      'negatif', p.negatif,
      'avis_prec', p.avis_prec,
      'negatif_prec', p.negatif_prec,
      'evolution_negatifs', case when p.negatif_prec > 0 then round((p.negatif - p.negatif_prec) * 100.0 / p.negatif_prec)::int end,
      'extrait', e.extrait,
      'plat_extrait', e.plat,
      'sentiment_extrait', e.sentiment
    ) order by p.avis desc, p.libelle), '[]'::jsonb) as liste
    from par_theme p
    left join lateral (
      select x.extrait, x.plat, x.sentiment
      from compte x
      where x.theme = p.code and x.jour between p_debut and p_fin and char_length(coalesce(x.extrait, '')) >= 15
      order by (x.sentiment = case
                  when p.negatif >= p.positif and p.negatif >= p.neutre then 'negatif'
                  when p.positif >= p.neutre then 'positif' else 'neutre' end) desc,
               x.confiance desc, x.jour desc, x.id desc
      limit 1
    ) e on true
    where p.avis > 0
  ),
  service as (
    select m.plat,
      count(*) filter (where r.statut = 'reservee') as non_servis,
      count(*) filter (where r.statut in ('servie', 'reservee')) as reserves
    from public.reservations r
    join public.menus m on m.id = r.menu_id
    where m.jour < current_date
      and public.service_pointe(m.jour)
    group by m.plat
  ),
  par_plat as (
    select a.plat,
      count(*) as avis,
      count(*) filter (
        where exists (select 1 from compte x where x.avis_id = a.id and x.theme = 'portion' and x.sentiment = 'negatif')
          and a.commentaire ~* '(trop (grand|gros|copieu|plein|rempli)|énorm|enorm|pas fini|pas pu finir|jeté|jete|gaspill|poubelle|reste)'
      ) as trop_grande
    from public.avis a
    where a.cree_le::date between p_debut and p_fin
    group by a.plat
    having count(*) >= 5
  ),
  portion_json as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'plat', pp.plat,
      'avis', pp.avis,
      'trop_grande', pp.trop_grande,
      'part_pct', round(pp.trop_grande * 100.0 / pp.avis)::int,
      'taux_non_servis', case when s.reserves > 0 then round(s.non_servis * 100.0 / s.reserves, 1) end
    ) order by pp.trop_grande * 1.0 / pp.avis desc, pp.plat), '[]'::jsonb) as liste
    from (select * from par_plat order by trop_grande * 1.0 / avis desc, plat limit 6) pp
    left join service s on s.plat = pp.plat
  )
  select jsonb_build_object(
    'debut', p_debut,
    'fin', p_fin,
    'avis_total', (select count(*) from public.avis a where a.cree_le::date between p_debut and p_fin),
    'avis_analyses', (select count(distinct x.avis_id) from compte x where x.jour between p_debut and p_fin),
    'avis_sans_codage', (select count(*) from public.avis a where a.cree_le::date between p_debut and p_fin
                           and not exists (select 1 from public.codages c where c.avis_id = a.id)),
    'codages_a_revoir', (select count(*) from public.codages c where c.statut = 'a_revoir'),
    'note_moyenne', (select round(avg(a.etoiles), 1) from public.avis a where a.cree_le::date between p_debut and p_fin),
    'valides', (select count(*) from compte x where x.statut = 'valide' and x.jour between p_debut and p_fin),
    'corriges', (select count(*) from compte x where x.statut = 'corrige' and x.jour between p_debut and p_fin),
    'accord_ia_humain', (select case when count(*) > 0
                                 then round(count(*) filter (where x.statut = 'valide') * 100.0 / count(*)) end
                         from compte x where x.statut in ('valide', 'corrige')),
    'sources', (select jsonb_build_object(
                  'ia', count(*) filter (where x.source = 'ia'),
                  'mots_cles', count(*) filter (where x.source = 'mots_cles'),
                  'humain', count(*) filter (where x.source = 'humain'))
                from compte x where x.jour between p_debut and p_fin),
    'themes', (select liste from themes_json),
    'portion', (select liste from portion_json)
  ) into resultat;

  return resultat;
end;
$$;

revoke execute on function public.chiffres_pilotage(date)           from public, anon;
revoke execute on function public.historique_service(date, integer) from public, anon;
grant  execute on function public.chiffres_pilotage(date)           to authenticated;
grant  execute on function public.historique_service(date, integer) to authenticated;
