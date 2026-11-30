# Ajouter une cantine

CantiJuste sert plusieurs cantines avec **une seule appli en ligne** : chaque cantine a sa propre adresse et sa propre base Supabase. Les données d'une école ne peuvent pas apparaître chez une autre, par construction : ce ne sont pas les mêmes bases, et un compte d'une base n'est pas reconnu par une autre.

Compter une trentaine de minutes par cantine.

## 1. La base de la cantine
1. Créer un projet Supabase (région la plus proche, par exemple Europe de l'Ouest).
2. *SQL Editor* : coller `supabase/schema.sql` et l'exécuter. Noter la clé affichée à la fin (`PAIEMENT_CLE_SERVEUR`).
3. *Project Settings > API* : noter l'URL et la clé publique (`anon`). Jamais la clé `service_role`.
4. *Authentication > URL Configuration* : mettre l'adresse de la cantine dans « Site URL » et « Redirect URLs ».

## 2. L'adresse
1. Choisir l'adresse, par exemple `plateau.cantijuste.ci`.
2. *Vercel > Settings > Domains* : ajouter cette adresse au projet.

## 3. Les réglages dans Vercel
Ajouter la cantine aux deux variables (*Settings > Environment Variables*), puis redéployer.

`VITE_ETABLISSEMENTS` (lue par l’appli, ne contient que des valeurs publiques ; `contact` est facultatif) :
```json
{
  "plateau.cantijuste.ci": { "nom": "Cantine du Plateau", "url": "https://xxxx.supabase.co", "cle": "clé publique anon", "contact": "donnees@plateau.ci" }
}
```

`ETABLISSEMENTS_SERVEUR` (lue seulement par les fonctions serveur, contient les secrets) :
```json
{
  "plateau.cantijuste.ci": {
    "supabase_url": "https://xxxx.supabase.co",
    "supabase_cle": "clé publique anon",
    "cinetpay_apikey": "…",
    "cinetpay_site_id": "…",
    "cinetpay_secret_key": "…",
    "paiement_cle_serveur": "clé affichée à l'étape 1"
  }
}
```
Les champs CinetPay sont facultatifs tant que la cantine n'a pas de compte marchand.

## 4. L'ouverture
1. Ouvrir l'adresse, créer le compte du gérant, puis dans le *SQL Editor* de sa base : `update public.profiles set role = 'admin' where email = '…';`
2. Inscriptions : *Pilotage > Qui peut s'inscrire*, importer la liste et activer « Inscription réservée à la liste ».
3. Paiement : `update public.reglages_etablissement set paiement_simule = false;` (recharge CinetPay si elle est configurée, sinon au guichet par l'admin).
4. Ne lancer aucun fichier `donnees_*.sql`.

## Mettre à jour toutes les cantines
Un nouveau patch SQL (`supabase/patchs/…`) se colle dans le *SQL Editor* de **chaque** base. Les scripts sont relançables : en cas de doute, on peut le relancer sans risque. Le code de l'appli, lui, se met à jour pour toutes les cantines en un seul déploiement.

## Une seule cantine
Sans `VITE_ETABLISSEMENTS` ni `ETABLISSEMENTS_SERVEUR`, l'appli utilise les variables simples (`VITE_SUPABASE_URL`, `CINETPAY_APIKEY`…) : c'est le cas de la démo.
