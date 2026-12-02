-- =====================================================================
-- PATCH COMPTOIR (02/12/2026) : la liste des commandes du jour donne aussi le créneau de passage.
-- Sert au comptoir (« Attendus maintenant ») et au service (« Prochains passages »).
-- À coller tel quel dans Supabase > SQL Editor (relançable).
-- =====================================================================

-- Le type de retour change (colonne creneau en plus) : on supprime l'ancienne version avant de la recréer
drop function if exists public.commandes_du_jour(date);

create or replace function public.commandes_du_jour(p_jour date default null)
returns table (
  reservation_id bigint,
  nom            text,
  plat           text,
  photo_url      text,
  alternative    boolean,
  code_retrait   text,
  statut         text,
  servie_le      timestamptz,
  allergies      text[],
  creneau        time
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.est_personnel() then
    return;
  end if;

  return query
  select
    r.id,
    p.nom,
    case when r.alternative then m.plat_alternatif else m.plat end,
    case when r.alternative then coalesce(nullif(m.photo_alternative, ''), m.photo_url) else m.photo_url end,
    r.alternative,
    r.code_retrait,
    r.statut,
    r.servie_le,
    p.allergies,
    r.creneau
  from public.reservations r
  join public.menus m on m.id = r.menu_id
  join public.profiles p on p.id = r.eleve_id
  where m.jour = coalesce(p_jour, (now() at time zone 'Africa/Abidjan')::date)
    and r.statut <> 'annulee'
  order by p.nom, r.id;
end;
$$;

revoke execute on function public.commandes_du_jour(date) from public, anon;
grant  execute on function public.commandes_du_jour(date) to authenticated;
