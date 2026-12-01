-- Données des tests de parcours (tests/parcours.spec.js), sur une base Supabase locale déjà remplie avec les données de démo.
-- Garantit, même le week-end : un menu aujourd'hui, un ticket « 4242 » à remettre au comptoir et un solde pour l'élève démo. Relançable.

-- Les comptes de démo créés par SQL reçoivent leur identité « e-mail », comme ceux créés par l'inscription
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u
where u.email like '%demo%cantijuste.ci'
  and not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- L'élève démo a de quoi réserver
update public.profiles set solde = greatest(solde, 20000) where email = 'eleve.demo@cantijuste.ci';

do $$
declare
  aujourdhui   date := (now() at time zone 'Africa/Abidjan')::date;
  convive      uuid;
  menu_du_jour public.menus.id%type;
begin
  select id into convive from public.profiles where email = 'histo001@demo.cantijuste.ci';

  if not exists (select 1 from public.menus where jour = aujourdhui and not retire) then
    insert into public.menus (jour, entree, plat, dessert, boisson, allergenes, prix, prix_employe, photo_url, contenu)
    select aujourdhui, entree, plat, dessert, boisson, allergenes, prix, prix_employe, photo_url, contenu
    from public.menus
    where not retire
    order by jour desc, id
    limit 1;
  end if;
  select id into menu_du_jour from public.menus where jour = aujourdhui and not retire order by id limit 1;

  delete from public.reservations where eleve_id = convive and jour = aujourdhui;
  delete from public.reservations where code_retrait = '4242' and jour = aujourdhui;
  insert into public.reservations (eleve_id, menu_id, statut, code_retrait, montant, alternative, creneau)
  select convive, m.id, 'reservee', '4242', m.prix, false, time '12:00'
  from public.menus m
  where m.id = menu_du_jour;
end $$;
