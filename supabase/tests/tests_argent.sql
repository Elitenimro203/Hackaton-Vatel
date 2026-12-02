-- Tests des fonctions d'argent et des règles de sécurité de CantiJuste.
-- Tout se passe dans une transaction annulée à la fin : la base n'est pas modifiée.
-- Lancement : psql "<adresse de la base>" -v ON_ERROR_STOP=1 -f supabase/tests/tests_argent.sql
-- (ou coller dans le SQL Editor d'une base de test). Le premier test en échec arrête tout avec « ÉCHEC : … ».

begin;

-- ---------------------------------------------------------------------
-- OUTILS
-- ---------------------------------------------------------------------
create function pg_temp.verifier(condition boolean, nom text) returns void language plpgsql as $$
begin
  if condition is not true then
    raise exception 'ÉCHEC : %', nom;
  end if;
  raise notice 'ok · %', nom;
end;
$$;

-- Agit comme l'utilisateur donné (rôle authenticated + jeton), ou redevient administrateur de la base avec null
create function pg_temp.connecter(p_id uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_id::text, ''), true);
  if p_id is null then
    execute 'reset role';
  else
    execute 'set local role authenticated';
  end if;
end;
$$;

create function pg_temp.solde(p_id uuid) returns integer language sql as $$
  select solde from public.profiles where id = p_id
$$;

-- ---------------------------------------------------------------------
-- DONNÉES DE TEST
-- ---------------------------------------------------------------------
update public.reglages_etablissement set paiement_simule = true, inscription_controlee = false;

insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'test.admin@test.ci',   '{"nom": "Admin Test"}'),
  ('e0000000-0000-0000-0000-000000000001', 'eleve.test.demo@cantijuste.ci', '{"nom": "Élève Test", "role": "eleve", "type_usager": "eleve"}'),
  ('e0000000-0000-0000-0000-000000000002', 'test.employe@test.ci', '{"nom": "Employé Test", "role": "eleve", "type_usager": "employe"}'),
  ('e0000000-0000-0000-0000-000000000003', 'test.autre@test.ci',   '{"nom": "Autre Test", "role": "eleve"}'),
  ('b0000000-0000-0000-0000-000000000001', 'parent.test.demo@cantijuste.ci', '{"nom": "Parent Test", "role": "parent"}');

update public.profiles set role = 'admin' where id = 'a0000000-0000-0000-0000-000000000001';
update public.profiles set allergies = '{arachide}' where id = 'e0000000-0000-0000-0000-000000000001';
insert into public.liens_parent (parent_id, eleve_id)
values ('b0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001');

-- Un jour dans deux semaines (réservable), un jour passé (trop tard)
create temp table menus_test (cle text primary key, id bigint);
with insere as (
  insert into public.menus (jour, plat, prix, prix_employe, allergenes)
  values ((now() at time zone 'Africa/Abidjan')::date + 14, 'Plat test sans allergène', 1000, 1500, '{}'),
         ((now() at time zone 'Africa/Abidjan')::date + 15, 'Plat test arachide', 1000, 1500, '{arachide}'),
         ((now() at time zone 'Africa/Abidjan')::date - 3, 'Plat test passé', 1000, 1500, '{}')
  returning id, plat
)
insert into menus_test
select case plat when 'Plat test sans allergène' then 'futur' when 'Plat test arachide' then 'arachide' else 'passe' end, id
from insere;
grant select on menus_test to authenticated;

-- ---------------------------------------------------------------------
-- 1. PROFIL PROTÉGÉ
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  refuse boolean;
begin
  perform pg_temp.connecter(eleve);
  begin
    update public.profiles set solde = 99999 where id = eleve;
    refuse := false;
  exception when others then
    refuse := true;
  end;
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(refuse, 'un élève ne peut pas changer son solde');

  perform pg_temp.connecter(eleve);
  begin
    update public.profiles set type_usager = 'employe' where id = eleve;
    refuse := false;
  exception when others then
    refuse := true;
  end;
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(refuse, 'un élève ne peut pas changer son tarif');

  perform pg_temp.connecter(eleve);
  update public.profiles set nom = 'Pirate' where id = 'e0000000-0000-0000-0000-000000000003';
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(
    (select nom from public.profiles where id = 'e0000000-0000-0000-0000-000000000003') = 'Autre Test',
    'un élève ne peut pas modifier le profil d''un autre'
  );
end $$;

-- ---------------------------------------------------------------------
-- 2. CRÉDIT PAR L'ADMIN
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  employe uuid := 'e0000000-0000-0000-0000-000000000002';
  admin uuid := 'a0000000-0000-0000-0000-000000000001';
  reponse text;
begin
  perform pg_temp.connecter(eleve);
  reponse := public.crediter(eleve, 5000, 'Essai');
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse <> 'ok' and pg_temp.solde(eleve) = 0, 'un élève ne peut pas se créditer');

  perform pg_temp.connecter(admin);
  reponse := public.crediter(eleve, 100001, 'Trop');
  perform pg_temp.verifier(reponse <> 'ok', 'crédit admin plafonné à 100 000 F');
  reponse := public.crediter(eleve, -500, 'Négatif');
  perform pg_temp.verifier(reponse <> 'ok', 'crédit négatif refusé');
  perform public.crediter(eleve, 5000, 'Crédit test');
  perform public.crediter(employe, 5000, 'Crédit test');
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(pg_temp.solde(eleve) = 5000, 'crédit admin ajouté au solde');
  perform pg_temp.verifier(
    exists (select 1 from public.mouvements where eleve_id = eleve and montant = 5000 and motif = 'Crédit test'),
    'crédit admin inscrit dans les mouvements'
  );
end $$;

-- ---------------------------------------------------------------------
-- 3. RÉSERVATION
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  employe uuid := 'e0000000-0000-0000-0000-000000000002';
  autre uuid := 'e0000000-0000-0000-0000-000000000003';
  futur bigint := (select id from menus_test where cle = 'futur');
  arachide bigint := (select id from menus_test where cle = 'arachide');
  passe bigint := (select id from menus_test where cle = 'passe');
  reponse jsonb;
begin
  perform pg_temp.connecter(autre);
  reponse := public.reserver(futur);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean is not true, 'réservation refusée sans solde suffisant');

  perform pg_temp.connecter(eleve);
  reponse := public.reserver(passe);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean is not true, 'réservation refusée après la veille 18 h');

  perform pg_temp.connecter(eleve);
  reponse := public.reserver(futur);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean and pg_temp.solde(eleve) = 4000, 'élève débité de 1 000 F');

  perform pg_temp.connecter(eleve);
  reponse := public.reserver(futur);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean is not true and pg_temp.solde(eleve) = 4000, 'un seul repas par jour');

  perform pg_temp.connecter(employe);
  reponse := public.reserver(futur);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean and pg_temp.solde(employe) = 3500, 'employé débité de 1 500 F');

  -- Allergie : refus sans confirmation, puis réservation confirmée et parent prévenu
  perform pg_temp.connecter(eleve);
  reponse := public.reserver(arachide);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(
    (reponse ->> 'ok')::boolean is not true and reponse -> 'alerte_allergie' ? 'arachide' and pg_temp.solde(eleve) = 4000,
    'plat allergène refusé sans confirmation'
  );

  perform pg_temp.connecter(eleve);
  reponse := public.reserver(arachide, null, true);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean and pg_temp.solde(eleve) = 3000, 'plat allergène réservé après confirmation');
  perform pg_temp.verifier(
    exists (select 1 from public.alertes where eleve_id = eleve and menu_id = arachide),
    'alerte allergie créée pour le parent'
  );
end $$;

-- ---------------------------------------------------------------------
-- 4. ANNULATION
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  autre uuid := 'e0000000-0000-0000-0000-000000000003';
  futur bigint := (select id from menus_test where cle = 'futur');
  passe bigint := (select id from menus_test where cle = 'passe');
  resa bigint := (select id from public.reservations where eleve_id = eleve and menu_id = futur and statut = 'reservee');
  resa_passee bigint;
  reponse text;
begin
  perform pg_temp.connecter(autre);
  reponse := public.annuler(resa);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse <> 'ok', 'on ne peut pas annuler le repas d''un autre');

  perform pg_temp.connecter(eleve);
  reponse := public.annuler(resa);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse = 'ok' and pg_temp.solde(eleve) = 4000, 'annulation remboursée en entier');

  perform pg_temp.connecter(eleve);
  reponse := public.annuler(resa);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse <> 'ok' and pg_temp.solde(eleve) = 4000, 'pas de double remboursement');

  insert into public.reservations (eleve_id, menu_id, statut, code_retrait, montant)
  values (eleve, passe, 'reservee', '9999', 1000) returning id into resa_passee;
  perform pg_temp.connecter(eleve);
  reponse := public.annuler(resa_passee);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse <> 'ok' and pg_temp.solde(eleve) = 4000, 'annulation refusée après la veille 18 h');
  delete from public.reservations where id = resa_passee;
end $$;

-- ---------------------------------------------------------------------
-- 5. RECHARGE SIMULÉE (mode démo)
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  autre uuid := 'e0000000-0000-0000-0000-000000000003';
  employe uuid := 'e0000000-0000-0000-0000-000000000002';
  parent uuid := 'b0000000-0000-0000-0000-000000000001';
  reponse text;
begin
  perform pg_temp.connecter(eleve);
  perform pg_temp.verifier(public.recharger_mobile_money(eleve, 499, 'Wave') <> 'ok', 'recharge sous 500 F refusée');
  perform pg_temp.verifier(public.recharger_mobile_money(eleve, 50001, 'Wave') <> 'ok', 'recharge au-dessus de 50 000 F refusée');
  perform pg_temp.verifier(public.recharger_mobile_money(autre, 1000, 'Wave') <> 'ok', 'on ne recharge pas le compte d''un inconnu');
  perform pg_temp.connecter(parent);
  reponse := public.recharger_mobile_money(eleve, 1000, 'Wave');
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse = 'ok' and pg_temp.solde(eleve) = 5000, 'un parent recharge son enfant');

  perform pg_temp.connecter(employe);
  reponse := public.recharger_mobile_money(employe, 1000, 'Wave');
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse <> 'ok', 'recharge simulée refusée à un compte qui n''est pas de démonstration');

  update public.reglages_etablissement set paiement_simule = false;
  perform pg_temp.connecter(eleve);
  reponse := public.recharger_mobile_money(eleve, 1000, 'Wave');
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(reponse <> 'ok' and pg_temp.solde(eleve) = 5000, 'recharge simulée coupée chez un vrai client');
end $$;

-- ---------------------------------------------------------------------
-- 6. PAIEMENT RÉEL (CinetPay) : seul le serveur, avec la clé, crédite
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  cle text := (select cle from public.secret_serveur);
  paiement jsonb;
  identifiant text;
  refuse boolean;
begin
  perform pg_temp.connecter(eleve);
  paiement := public.demarrer_paiement(eleve, 2502, 'Wave');
  perform pg_temp.verifier((paiement ->> 'ok')::boolean is not true, 'montant non multiple de 5 refusé');
  paiement := public.demarrer_paiement(eleve, 2500, 'Wave');
  identifiant := paiement ->> 'transaction_id';
  perform pg_temp.verifier((paiement ->> 'ok')::boolean and identifiant is not null, 'paiement démarré en attente');

  begin
    perform 1 from public.secret_serveur;
    refuse := false;
  exception when others then
    refuse := true;
  end;
  perform pg_temp.verifier(refuse, 'la clé du serveur est illisible depuis l''appli');

  begin
    perform public.confirmer_paiement('fausse-cle', identifiant, 'ACCEPTED', 2500);
    refuse := false;
  exception when others then
    refuse := true;
  end;
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(refuse and pg_temp.solde(eleve) = 5000, 'confirmation refusée sans la clé du serveur');

  perform pg_temp.verifier(public.confirmer_paiement(cle, identifiant, 'WAITING_FOR_CUSTOMER', null) = 'en_attente', 'paiement encore en attente');
  perform pg_temp.verifier(public.confirmer_paiement(cle, identifiant, 'ACCEPTED', 2500) = 'reussi'
                           and pg_temp.solde(eleve) = 7500, 'paiement accepté crédité');
  perform pg_temp.verifier(public.confirmer_paiement(cle, identifiant, 'ACCEPTED', 2500) = 'reussi'
                           and pg_temp.solde(eleve) = 7500, 'notification rejouée sans double crédit');

  perform pg_temp.connecter(eleve);
  identifiant := public.demarrer_paiement(eleve, 1000, 'Wave') ->> 'transaction_id';
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(public.confirmer_paiement(cle, identifiant, 'ACCEPTED', 100) = 'echoue'
                           and pg_temp.solde(eleve) = 7500, 'montant différent de celui demandé : rien n''est crédité');
end $$;

-- ---------------------------------------------------------------------
-- 7. SERVICE AU COMPTOIR
-- ---------------------------------------------------------------------
do $$
declare
  reponse jsonb;
begin
  perform pg_temp.connecter('e0000000-0000-0000-0000-000000000001');
  reponse := public.marquer_servie('1234');
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean is not true, 'un élève ne peut pas marquer un repas servi');
end $$;

-- Retrait par le QR : le jeton aléatoire ouvre la même carte que le code, et seulement le jour du repas
do $$
declare
  admin     uuid := 'a0000000-0000-0000-0000-000000000001';
  convive   uuid := 'e0000000-0000-0000-0000-000000000003';
  aujourdhui date := (now() at time zone 'Africa/Abidjan')::date;
  menu_jour bigint;
  jeton_jour text;
  jeton_passe text;
  par_jeton jsonb;
  par_code  jsonb;
begin
  update public.profiles set allergies = '{lait}' where id = convive;
  insert into public.menus (jour, plat, prix, prix_employe, allergenes)
  values (aujourdhui, 'Plat test du jour', 1000, 1500, '{lait}') returning id into menu_jour;
  insert into public.reservations (eleve_id, menu_id, jour, code_retrait, montant)
  values (convive, menu_jour, aujourdhui, '4321', 1000) returning jeton_retrait into jeton_jour;
  insert into public.reservations (eleve_id, menu_id, jour, code_retrait, montant)
  values (convive, (select id from menus_test where cle = 'passe'), aujourdhui - 3, '4322', 1000) returning jeton_retrait into jeton_passe;

  perform pg_temp.verifier(jeton_jour ~ '^[0-9a-f]{32}$' and jeton_jour <> jeton_passe, 'chaque réservation a son propre jeton de 32 caractères');

  perform pg_temp.connecter(convive);
  par_jeton := public.lire_ticket_jeton(jeton_jour);
  perform pg_temp.connecter(null);
  perform pg_temp.verifier(par_jeton ->> 'resultat' = 'refuse', 'un élève ne peut pas lire un ticket par son jeton');

  perform pg_temp.connecter(admin);
  par_jeton := public.lire_ticket_jeton(jeton_jour);
  par_code := public.lire_ticket('4321');
  perform pg_temp.verifier(par_jeton = par_code and par_jeton ->> 'resultat' = 'a_remettre', 'le jeton ouvre la même carte que le code');
  perform pg_temp.verifier(par_jeton -> 'risques' = '["lait"]'::jsonb, 'l''alerte allergie est la même que par le code');
  perform pg_temp.verifier(public.lire_ticket_jeton('0123456789abcdef0123456789abcdef') ->> 'resultat' = 'inconnu', 'un jeton inventé est refusé');
  perform pg_temp.verifier(public.lire_ticket_jeton('CJ:4321') ->> 'resultat' = 'inconnu', 'un ancien QR avec le code seul ne passe pas par le jeton');
  perform pg_temp.verifier(public.lire_ticket_jeton(jeton_passe) ->> 'resultat' = 'pas_aujourdhui', 'un ticket d''un autre jour est refusé');
  perform public.marquer_servie('4321');
  perform pg_temp.verifier(public.lire_ticket_jeton(jeton_jour) ->> 'resultat' = 'deja_servi', 'un ticket déjà retiré est refusé');
  perform pg_temp.connecter(null);
end $$;

-- ---------------------------------------------------------------------
-- 8. INSCRIPTION CONTRÔLÉE
-- ---------------------------------------------------------------------
do $$
declare
  refuse boolean;
begin
  insert into public.inscrits (email, nom, type_usager) values ('liste.employe@test.ci', 'Sur La Liste', 'employe');
  update public.reglages_etablissement set inscription_controlee = true;

  begin
    insert into auth.users (email, raw_user_meta_data) values ('intrus@test.ci', '{"type_usager": "eleve"}');
    refuse := false;
  exception when others then
    refuse := true;
  end;
  perform pg_temp.verifier(refuse, 'inscription hors liste refusée');

  insert into auth.users (email, raw_user_meta_data) values ('liste.employe@test.ci', '{"type_usager": "eleve"}');
  perform pg_temp.verifier(
    (select type_usager from public.profiles where email = 'liste.employe@test.ci') = 'employe',
    'le tarif vient de la liste, pas de la déclaration'
  );

  insert into auth.users (email, raw_user_meta_data) values ('parent.libre@test.ci', '{"role": "parent"}');
  perform pg_temp.verifier(exists (select 1 from public.profiles where email = 'parent.libre@test.ci'), 'un parent s''inscrit librement');
  update public.reglages_etablissement set inscription_controlee = false;
end $$;

-- ---------------------------------------------------------------------
-- 9. SUPPRESSION DU COMPTE (droit à l'effacement)
-- ---------------------------------------------------------------------
do $$
declare
  eleve uuid := 'e0000000-0000-0000-0000-000000000001';
  mouvements_avant integer := (select count(*) from public.mouvements where eleve_id = 'e0000000-0000-0000-0000-000000000001');
  reponse jsonb;
begin
  perform pg_temp.connecter(eleve);
  reponse := public.supprimer_mes_donnees();
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean is not true, 'suppression refusée tant qu''il reste de l''argent');

  update public.profiles set solde = 0 where id = eleve;
  delete from public.reservations where eleve_id = eleve and statut = 'reservee';
  perform pg_temp.connecter(eleve);
  reponse := public.supprimer_mes_donnees();
  perform pg_temp.connecter(null);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean, 'suppression acceptée');
  perform pg_temp.verifier(
    (select nom = 'Compte supprimé' and allergies = '{}' and email like 'supprime-%' from public.profiles where id = eleve),
    'nom, e-mail et allergies effacés'
  );
  perform pg_temp.verifier(not exists (select 1 from public.liens_parent where eleve_id = eleve), 'lien avec le parent retiré');
  perform pg_temp.verifier(
    (select count(*) from public.mouvements where eleve_id = eleve) = mouvements_avant,
    'historique comptable conservé'
  );
  perform pg_temp.verifier(
    (select encrypted_password = '' and email like 'supprime-%' from auth.users where id = eleve),
    'plus de connexion possible'
  );
end $$;

-- ---------------------------------------------------------------------
-- STOCKS : produit, fournisseur, livraison, inventaire
-- ---------------------------------------------------------------------
do $$
declare
  admin uuid := 'a0000000-0000-0000-0000-000000000001';
  eleve uuid := (select id from public.profiles where role = 'eleve' limit 1);
  resultat jsonb;
  fournisseur bigint;
  produit bigint;
begin
  perform pg_temp.connecter(eleve);
  resultat := public.creer_produit('Gombo', 'kg', 3, 8, null);
  perform pg_temp.verifier(not (resultat ->> 'ok')::boolean, 'un élève ne crée pas de produit');

  perform pg_temp.connecter(admin);
  resultat := public.enregistrer_fournisseur(null, 'Marché test', '07 00 00 00 00', 'Lundi');
  fournisseur := (resultat ->> 'id')::bigint;
  perform pg_temp.verifier((resultat ->> 'ok')::boolean, 'fournisseur créé');
  resultat := public.enregistrer_fournisseur(null, 'marché TEST', null, null);
  perform pg_temp.verifier(not (resultat ->> 'ok')::boolean, 'pas de fournisseur en double');

  resultat := public.creer_produit('Gombo test', 'kg', 3, 8, fournisseur);
  produit := (resultat ->> 'id')::bigint;
  perform pg_temp.verifier((resultat ->> 'ok')::boolean, 'produit créé avec sa réserve');
  perform pg_temp.verifier((select quantite from public.ingredients where id = produit) = 8, 'réserve de départ enregistrée');
  perform pg_temp.verifier(exists (select 1 from public.mouvements_stock where ingredient_id = produit and motif = 'Premier inventaire'), 'premier inventaire tracé');
  perform pg_temp.verifier(not (public.creer_produit('Gombo test', 'kg', 1, 1, null) ->> 'ok')::boolean, 'pas de produit en double');
  perform pg_temp.verifier(not (public.creer_produit('Sel', 'sac', 1, 1, null) ->> 'ok')::boolean, 'unité refusée');

  resultat := public.enregistrer_livraison(fournisseur, jsonb_build_array(jsonb_build_object('ingredient_id', produit, 'quantite', 12, 'prix_unitaire', 900)), 10800);
  perform pg_temp.verifier((resultat ->> 'ok')::boolean, 'livraison enregistrée');
  perform pg_temp.verifier((select quantite = 20 and prix_unitaire = 900 from public.ingredients where id = produit), 'stock monté et prix retenu');
  perform pg_temp.verifier(
    not (public.enregistrer_livraison(fournisseur, jsonb_build_array(jsonb_build_object('ingredient_id', produit, 'quantite', -3)), null) ->> 'ok')::boolean,
    'quantité livrée négative refusée'
  );

  perform pg_temp.verifier(
    not (public.enregistrer_inventaire(jsonb_build_array(jsonb_build_object('ingredient_id', produit, 'compte', 18))) ->> 'ok')::boolean,
    'écart sans motif refusé'
  );
  resultat := public.enregistrer_inventaire(jsonb_build_array(jsonb_build_object('ingredient_id', produit, 'compte', 18, 'motif', 'Perte')));
  perform pg_temp.verifier((resultat ->> 'ok')::boolean and (resultat ->> 'valeur')::integer = -1800, 'inventaire : écart chiffré à −1 800');
  perform pg_temp.verifier((select quantite from public.ingredients where id = produit) = 18, 'stock corrigé par l''inventaire');

  perform pg_temp.connecter(eleve);
  perform pg_temp.verifier(not exists (select 1 from public.fournisseurs), 'un élève ne voit pas les fournisseurs');
  perform pg_temp.connecter(null);
end $$;

-- ---------------------------------------------------------------------
-- DROITS REPAS : offert, plafonné, participation
-- ---------------------------------------------------------------------
do $$
declare
  admin   uuid := 'a0000000-0000-0000-0000-000000000001';
  employe uuid := 'e0000000-0000-0000-0000-000000000002';
  eleve   uuid := (select id from public.profiles where role = 'eleve' and type_usager = 'eleve' limit 1);
  debut   date := (date_trunc('month', current_date) + interval '2 months')::date;
  menu_a bigint; menu_b bigint; menu_c bigint;
  resa_a bigint;
  solde_avant integer;
  reponse jsonb;
begin
  insert into public.menus (jour, plat, prix, prix_employe, allergenes) values (debut + 1, 'Plat droit A', 1000, 1500, '{}') returning id into menu_a;
  insert into public.menus (jour, plat, prix, prix_employe, allergenes) values (debut + 2, 'Plat droit B', 1000, 1500, '{}') returning id into menu_b;
  insert into public.menus (jour, plat, prix, prix_employe, allergenes) values (debut + 3, 'Plat droit C', 1000, 1200, '{}') returning id into menu_c;
  update public.profiles set solde = 5000 where id = employe;

  perform pg_temp.connecter(eleve);
  perform pg_temp.verifier(not (public.enregistrer_regle_repas('offert', null, null) ->> 'ok')::boolean, 'un élève ne change pas la règle du repas');

  perform pg_temp.connecter(admin);
  perform pg_temp.verifier(not (public.enregistrer_regle_repas('plafonne', 0, null) ->> 'ok')::boolean, 'plafond à 0 refusé');
  perform pg_temp.verifier((public.enregistrer_regle_repas('plafonne', 1, null) ->> 'ok')::boolean, 'règle plafonnée à 1 repas par mois');

  perform pg_temp.connecter(employe);
  solde_avant := pg_temp.solde(employe);
  reponse := public.reserver(menu_a);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean and pg_temp.solde(employe) = solde_avant, 'plafonné : premier repas offert');
  select id into resa_a from public.reservations where eleve_id = employe and menu_id = menu_a;
  perform pg_temp.verifier((select montant = 0 and part_hotel = 1500 from public.reservations where id = resa_a), 'part de l''hôtel gardée sur la réservation');
  perform pg_temp.verifier((public.mon_droit_repas() ->> 'regle') = 'plafonne', 'l''employé lit sa règle');
  reponse := public.reserver(menu_b);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean and pg_temp.solde(employe) = solde_avant - 1500, 'plafonné : au-delà, le prix employé');
  perform pg_temp.verifier(public.annuler(resa_a) = 'ok' and pg_temp.solde(employe) = solde_avant - 1500, 'annuler un repas offert ne crédite rien');

  perform pg_temp.connecter(admin);
  perform pg_temp.verifier((public.enregistrer_regle_repas('participation', null, 300) ->> 'ok')::boolean, 'règle participation à 300 F');
  perform pg_temp.connecter(employe);
  reponse := public.reserver(menu_c);
  perform pg_temp.verifier((reponse ->> 'ok')::boolean and pg_temp.solde(employe) = solde_avant - 1800, 'participation : l''employé paie 300 F');
  perform pg_temp.verifier((select part_hotel from public.reservations where eleve_id = employe and menu_id = menu_c) = 900, 'participation : l''hôtel paie le reste');

  perform pg_temp.connecter(admin);
  perform pg_temp.verifier(((public.bilan_droits_repas(debut) ->> 'part_hotel')::integer) = 900, 'bilan du mois : part de l''hôtel');
  perform public.enregistrer_regle_repas('payant', null, null);
  perform pg_temp.connecter(null);
end $$;

select 'Tous les tests sont passés.' as resultat;

rollback;
