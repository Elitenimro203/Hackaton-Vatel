-- =========================================================
-- QR du ticket avec un jeton de retrait non devinable (30/11). Relançable.
-- Avant : le QR contenait « CJ:0812:2026-11-30 », donc n'importe qui pouvait fabriquer le QR d'un autre code.
-- Maintenant : chaque réservation a un jeton aléatoire de 32 caractères (122 bits) ; le QR ne contient que « CJ1:<jeton> ».
-- Pas de montant ni de donnée personnelle dans le QR. Le code à 4 chiffres reste le secours au comptoir.
-- =========================================================

-- 1. Le jeton : tiré au hasard à la création (les réservations existantes en reçoivent un aussi)
alter table public.reservations
  add column if not exists jeton_retrait text not null default replace(gen_random_uuid()::text, '-', '');

create unique index if not exists reservations_jeton_unique on public.reservations (jeton_retrait);

-- 2. Lire un ticket par son jeton : mêmes contrôles et même carte de remise que lire_ticket(code).
-- Le jeton est cherché sur tous les jours : un ticket d'un autre jour est refusé (« pas_aujourdhui »),
-- un ticket déjà retiré renvoie « deja_servi », l'alerte allergie est celle du parcours par code.
create or replace function public.lire_ticket_jeton(p_jeton text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  jeton_nettoye text := lower(regexp_replace(coalesce(p_jeton, ''), '[^0-9a-fA-F]', '', 'g'));
  aujourdhui    date := (now() at time zone 'Africa/Abidjan')::date;
  code_trouve   text;
  jour_trouve   date;
begin
  if not public.est_personnel() then
    return jsonb_build_object('ok', false, 'resultat', 'refuse', 'message', 'Réservé au personnel de la cantine.');
  end if;
  if jeton_nettoye !~ '^[0-9a-f]{32}$' then
    return jsonb_build_object('ok', false, 'resultat', 'inconnu', 'message', 'QR illisible : tape le code à 4 chiffres.');
  end if;

  select r.code_retrait, m.jour into code_trouve, jour_trouve
  from public.reservations r
  join public.menus m on m.id = r.menu_id
  where r.jeton_retrait = jeton_nettoye
    and r.statut <> 'annulee';

  if not found then
    return jsonb_build_object('ok', false, 'resultat', 'inconnu', 'message', 'Ticket inconnu ou annulé.');
  end if;
  if jour_trouve <> aujourdhui then
    return jsonb_build_object('ok', false, 'resultat', 'pas_aujourdhui', 'message', 'Pas pour aujourd''hui',
      'code_retrait', code_trouve, 'jour', jour_trouve);
  end if;

  -- Le code est unique parmi les réservations actives du jour : on renvoie exactement la carte du parcours par code
  return public.lire_ticket(code_trouve);
end;
$$;

revoke execute on function public.lire_ticket_jeton(text) from public, anon;
grant  execute on function public.lire_ticket_jeton(text) to authenticated;
