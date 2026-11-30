-- =====================================================================
-- Choix des élèves pour un jour : combien de repas réservés par plat (« 38 l'ont choisi » sur l'accueil).
-- Seulement des nombres par plat, jamais de nom : tout compte connecté peut la lire.
-- À coller une fois dans l'éditeur SQL de Supabase. Sans ce patch, l'accueil masque simplement le compteur.
-- =====================================================================
create or replace function public.choix_du_jour(p_jour date)
returns table (menu_id bigint, nombre integer)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, count(r.id)::integer
  from public.menus m
  left join public.reservations r on r.menu_id = m.id and r.statut <> 'annulee'
  where m.jour = p_jour
  group by m.id;
$$;

revoke execute on function public.choix_du_jour(date) from public, anon;
grant  execute on function public.choix_du_jour(date) to authenticated;
