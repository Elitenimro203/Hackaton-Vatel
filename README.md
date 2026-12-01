# CantiJuste

> **Le bon repas, pour la bonne personne, en bonne quantité.**

CantiJuste est une application de cantine pour les écoles et les entreprises. Les convives réservent leur repas sur leur téléphone et paient sans espèces. Les parents rechargent le compte et suivent ce que mange leur enfant. La cuisine sait chaque matin combien de repas préparer, pour qui, et avec quelles allergies.

- **Pour l'établissement** : moins de gaspillage (on cuisine ce qui est réservé), un comptoir plus rapide (code à 4 chiffres ou QR), zéro espèce à manipuler.
- **Pour les familles** : prix clairs, solde visible, allergies vérifiées sur chaque plat avec alerte au parent.
- **Pour la direction** : tableau de bord, stocks, rapport du mois exporté pour Excel, avis des convives lus et classés par l'IA.

| Élève · À table | Élève · carte cantine | Parent · Mes enfants | Admin · Service |
| --- | --- | --- | --- |
| ![À table](docs/captures/eleve_a_table_360.jpg) | ![Carte cantine](docs/captures/eleve_carte_cantine_360.jpg) | ![Mes enfants](docs/captures/parent_mes_enfants_360.jpg) | ![Service](docs/captures/admin_service_360.jpg) |

![Pilotage admin sur PC](docs/captures/admin_pilotage_1440.jpg)

---

## Fonctionnalités par rôle

### Élève ou employé
- **À table** : le prochain repas à réserver, un plat compatible avec son profil en grand, les autres plats du jour.
- **Menu de la semaine** : 4 plats au choix par jour (plus entrée, dessert, boisson), photo, allergènes, prix sur le bouton (« Je réserve · 1 000 F »), réservation en 3 touchers jusqu'à la veille 18 h, choix d'un créneau de passage.
- **Ticket** : code de retrait à 4 chiffres et QR code, lisibles hors ligne.
- **Mes repas** : solde en direct, tickets à venir (annulation remboursée jusqu'à la veille 18 h, « Je ne viendrai pas » jusqu'à 10 h avec moitié rendue), notes en étoiles, historique de chaque franc, recharge Mobile Money.
- **Carte cantine virtuelle** et **profil alimentaire** : allergies, régime (végétarien, sans porc, halal) ou contrainte libre.

### Parent
- **Mes enfants** : carte cantine de chaque enfant, alertes allergie en temps réel, profil alimentaire modifiable. L'enfant est lié avec un code à usage unique créé sur son propre téléphone (personne ne peut suivre un enfant sans lui).
- **Recharger** : Mobile Money (Wave, Orange Money, MTN MoMo, Moov Money) par la page sécurisée de CinetPay, de 500 à 50 000 F.
- **Ce qu'il mange** : repas réservés, servis et notés.

### Comptoir (personnel de cantine)
- Saisie du code ou scan du QR (sur tout téléphone avec caméra ; le QR ne contient qu'un jeton aléatoire vérifié par la base), carte de remise avec les allergies en rouge, « J'ai vérifié, remettre ».
- Liste des convives du jour, sans accès aux finances, menus ni stocks.

### Administration (barre latérale sur PC, onglets sur téléphone)
- **Pilotage** : gaspillage évité en FCFA, repas à préparer demain, graphique réservés / servis, prévision, plats favoris, crédit manuel d'un compte, **export du rapport du mois** (CSV).
- **Comptabilité du mois** : journal de chaque franc encaissé et consommé, synthèse avec avances des convives et encaissements Mobile Money à rapprocher du relevé CinetPay, relevé des repas des employés pour l'employeur (CSV pour Excel).
- **Qui peut s'inscrire** : import de la liste de la scolarité et des RH (CSV), inscription réservée à la liste, tarif élève / employé imposé par la liste, comptes hors liste signalés.
- **Service** : repas du jour par plat, liste des convives, « Allergies à surveiller ».
- **Menus** : semaine en grille, plat de remplacement, prix élève / employé, photo, allergènes, recette ; dupliquer, retirer (remboursement automatique), copier la semaine.
- **Stocks** : besoins calculés sur les réservations, stock déduit à chaque repas servi, liste de courses, livraisons.
- **Insights** : avis classés par thème et sentiment par l'IA (Claude), résumé de la semaine, file « À revoir » validée par un humain.
- **File d'attente** : simulation du midi et nombre de guichets à ouvrir.

### Plusieurs cantines
Une seule appli en ligne sert plusieurs cantines : chacune a son adresse (`plateau.cantijuste.ci`) et sa propre base, donc aucune donnée ne peut passer d'une école à l'autre. Mise à jour du code en un seul déploiement. Voir [docs/NOUVEL_ETABLISSEMENT.md](docs/NOUVEL_ETABLISSEMENT.md).

### Partout
Appli **installable** (PWA) sur Android et iOS, **mode hors ligne** (dernier menu, tickets, solde), mises à jour en temps réel, interface en français pensée d'abord pour un petit téléphone Android, thème sombre « Appétit ».

## Architecture

```
Téléphone / PC ──► React + Vite (PWA, hébergée sur Vercel)
                     │  supabase-js (clé publique + session de l'utilisateur)
                     ▼
                  Supabase
                  ├─ Auth (e-mail + mot de passe, mot de passe oublié)
                  ├─ Postgres + RLS sur chaque table
                  ├─ Fonctions SQL « security definer » pour l'argent et les statuts
                  └─ Temps réel (solde, réservations, alertes)
                     ▲
                  api/analyser-avis.js ──► API Claude (clé côté serveur seulement)
                  api/paiement-*.js    ◄──► CinetPay (Mobile Money, clés côté serveur seulement)
```

```
api/                  fonctions serveur Vercel (analyse des avis par l'IA, paiement CinetPay)
public/               icônes de l'appli, photos des plats
src/
  ecrans/             un fichier par écran (ecrans/admin/ pour Stocks, Insights, File)
  composants/         morceaux réutilisables (carte cantine, ticket, badges, fenêtres…)
  lib/                appels à Supabase, formatage des montants et des dates, règles métier
  index.css           le design (thème sombre « Appétit ») ; quelques feuilles par module
supabase/
  schema.sql          la base complète : tables, RLS, fonctions, droits (relançable)
  donnees_*.sql       données de démonstration (dates calculées le jour du lancement)
  patchs/             l'historique des scripts, déjà inclus dans schema.sql
docs/                 captures et rapport d'audit
```

**Stack** : React 19, Vite, JavaScript, CSS sans framework, Supabase, Recharts, lucide-react, qrcode, jsQR (lecture du QR au comptoir quand le navigateur ne sait pas le faire), vite-plugin-pwa, @anthropic-ai/sdk (côté serveur uniquement). Chaque rôle est chargé à la demande : un élève ne télécharge pas les écrans d'administration.

## Sécurité

- **RLS sur toutes les tables** : chacun ne voit que ses données, un parent seulement ses enfants liés, l'admin tout. Le rôle est lu par `mon_role()` (security definer) pour éviter la récursion.
- **Argent et statuts uniquement par fonctions SQL** (`reserver`, `annuler`, `signaler_absence`, `recharger_mobile_money`, `crediter`, `marquer_servie`, `retirer_menu`…) qui vérifient le rôle, les montants et les délais. Aucune écriture directe dans `mouvements` ; rôle, solde, tarif et profil alimentaire sont verrouillés par un déclencheur.
- **Tarif non falsifiable** : avec l'inscription contrôlée, un e-mail absent de la liste ne peut pas créer de compte élève ou employé, et le tarif vient de la liste, pas de ce que la personne déclare.
- Réservation **sous verrou** : deux réservations simultanées ne peuvent pas dépasser le solde.
- **Paiement réel sans confiance dans le navigateur** : le téléphone ne crée qu'un paiement « en attente ». Seul le serveur crédite, après avoir redemandé le statut à CinetPay (jamais celui envoyé par le navigateur), avec une clé que l'appli ne connaît pas (`confirmer_paiement`). Signature HMAC des notifications vérifiée, montant comparé, aucun double crédit si la notification revient.
- **Mode démo** : tant que `reglages_etablissement.paiement_simule` vaut `true`, la recharge est une simulation sans argent réel.
- **Aucune clé secrète dans le code** : seulement `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (publiques par conception, protégées par la RLS). La clé Claude vit dans les variables d'environnement Vercel, n'est lue que par `api/analyser-avis.js`, qui vérifie que l'appelant est admin.
- **Téléphone partagé** : le cache hors ligne est vidé à la déconnexion.
- **Données personnelles** : consentement daté à l'inscription, politique de confidentialité lisible avant et après connexion, bouton « Supprimer mon compte » qui efface nom, e-mail, allergies, liens et commentaires tout en gardant les montants anonymes pour la comptabilité.

## Vendre à un établissement

- **Sécurité et données** : lien « Sécurité » en bas de l'accueil, à montrer à la direction ou au service informatique.
- **Rapport pour la direction** : Pilotage > Rapports, imprimable en PDF (gaspillage évité en FCFA et en kilos, couverts, plats préférés).
- **Modèles à faire relire par un juriste** : [contrat de pilote](docs/contrats/CONTRAT_PILOTE.md) et [engagement de service](docs/contrats/ENGAGEMENT_DE_SERVICE.md).
- Avant le premier pilote : offre payante Supabase (sauvegardes quotidiennes) et Vercel, compte marchand CinetPay, déclaration ARTCI.

## Tests

`supabase/tests/tests_argent.sql` vérifie 43 règles : profil protégé, crédit admin, réservation (solde, délai, un repas par jour, tarif employé, allergie et alerte au parent), annulation, recharge simulée, paiement CinetPay (clé du serveur, double notification, montant falsifié), comptoir, inscription contrôlée et suppression du compte. Tout se passe dans une transaction annulée : on peut les lancer sur une base de test sans rien y laisser.

```bash
psql "<adresse de la base>" -v ON_ERROR_STOP=1 -f supabase/tests/tests_argent.sql
```

À chaque push, GitHub Actions (`.github/workflows/verifications.yml`) lance le lint, le build, `schema.sql` deux fois de suite sur un Postgres neuf, puis ces tests.

Les **parcours** sont joués dans un vrai navigateur (téléphone 360 px, `tests/parcours.spec.js`) sur un Supabase local neuf, rempli avec les données de démo : un élève réserve un plat compatible avec ses allergies puis l'annule et récupère son argent, le comptoir tape un code et remet le repas (et refuse le même code une seconde fois), un parent recharge son enfant par Mobile Money simulé. Sur sa machine, contre une base de démo : `PARCOURS_URL=http://localhost:5173 CODE_COMPTOIR=<code du jour> npm run test:parcours`.

## Installation

### 1. Supabase
1. Créer un projet Supabase.
2. *SQL Editor* : coller `supabase/schema.sql` et l'exécuter (relançable sans erreur).
3. *Authentication > URL Configuration* : ajouter l'adresse Vercel dans « Redirect URLs » (lien « mot de passe oublié »).
4. *Authentication > Providers > Email* : garder « Confirm email » activé en production (le désactiver seulement pour une démo).

### 2. Variables d'environnement

| Variable | Où | Rôle |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | `.env` et Vercel | Adresse du projet Supabase |
| `VITE_SUPABASE_ANON_KEY` | `.env` et Vercel | Clé publique (jamais la clé `service_role`) |
| `VITE_NOM_ETABLISSEMENT` | `.env` et Vercel | Nom affiché sous le logo, par exemple « Cantine du Plateau » |
| `VITE_CONTACT_DONNEES` | `.env` et Vercel | E-mail affiché dans la politique de confidentialité pour exercer ses droits |
| `VITE_TYPE_ETABLISSEMENT` | `.env` et Vercel | `personnel` pour le restaurant du personnel d'un hôtel ou d'une entreprise (collaborateurs, un seul prix, pas d'espace parent) ; `ecole` par défaut. Aussi réglable par adresse avec le champ `type` de `VITE_ETABLISSEMENTS`. En démo, le choix se fait à l'accueil. |
| `VITE_THEME` | `.env` et Vercel | `maison` (noir, ivoire et or, pour un hôtel ou un club) ou `appetit` (thème d'origine). Par défaut « Maison » au restaurant du personnel. Aussi réglable par adresse avec le champ `theme` de `VITE_ETABLISSEMENTS`. |
| `VITE_CLARTE` | `.env` et Vercel | `clair` ou `sombre` (thème « Maison » seulement). Champ `clarte` de `VITE_ETABLISSEMENTS`. |
| `VITE_COULEUR_PRINCIPALE` | `.env` et Vercel | Couleur du client au format `#RRGGBB` pour les boutons et les accents. Champ `couleur`. |
| `VITE_LOGO_ETABLISSEMENT` | `.env` et Vercel | Adresse `https://…` (ou `/fichier` dans `public`) du logo du client, à la place de « CantiJuste ». Champ `logo`. En démo, tout cela se règle aussi à l'accueil, bloc « Aux couleurs du client ». |
| `VITE_MODE_DEMO` | `.env` et Vercel | `true` affiche les comptes de démo en un clic ; `false` en production |
| `ANTHROPIC_API_KEY` | Vercel seulement | Analyse des avis par l'IA. Sans elle, l'analyse passe en mode secours (mots-clés) |
| `CINETPAY_APIKEY`, `CINETPAY_SITE_ID` | Vercel seulement | Identifiants du compte marchand CinetPay |
| `CINETPAY_SECRET_KEY` | Vercel seulement | Clé secrète CinetPay : vérifie la signature des notifications |
| `PAIEMENT_CLE_SERVEUR` | Vercel seulement | Clé affichée à la fin de `schema.sql` (table `secret_serveur`) |
| `URL_APPLI` | Vercel seulement | Adresse publique, par exemple `https://cantine.exemple.ci` (retour après paiement et notifications) |
| `VITE_ETABLISSEMENTS`, `ETABLISSEMENTS_SERVEUR` | Vercel | Plusieurs cantines : adresse → base Supabase (et secrets côté serveur). Voir [docs/NOUVEL_ETABLISSEMENT.md](docs/NOUVEL_ETABLISSEMENT.md) |

### 3. En local
```bash
cp .env.example .env      # puis coller l'URL et la clé publique Supabase
npm install
npm run dev
```

### 4. Déploiement Vercel
Importer le dépôt dans Vercel (préréglage Vite détecté), renseigner les variables ci-dessus, déployer. `api/analyser-avis.js` devient automatiquement une fonction serveur.

### 5. Mise en service chez un client
1. Créer le compte du gérant depuis l'appli, puis lui donner le rôle : `update public.profiles set role = 'admin' where email = '…';` (même chose avec `'cantine'` pour le comptoir).
2. **Inscriptions** : *Pilotage > Qui peut s'inscrire*, importer la liste des élèves et employés, puis activer « Inscription réservée à la liste ».
3. **Paiement** : ouvrir un compte marchand CinetPay (service Mobile Money, Côte d'Ivoire), renseigner les 5 variables de paiement dans Vercel, puis `update public.reglages_etablissement set paiement_simule = false;`. Sans compte CinetPay, passer quand même `paiement_simule` à `false` : la recharge se fait alors au guichet par l'admin.
4. `VITE_MODE_DEMO=false`, `VITE_NOM_ETABLISSEMENT` au nom du client.
5. Ne lancer **aucun** fichier `donnees_*.sql`.

## Démonstration

1. Créer depuis l'appli les comptes `eleve.demo@cantijuste.ci` (Élève), `parent.demo@cantijuste.ci` (Parent), `cantine.demo@cantijuste.ci` et `admin.demo@cantijuste.ci`, mot de passe `Demo2026!`.
2. Exécuter dans l'ordre : `donnees_demo.sql`, `historique_demo.sql`, `donnees_menus_semaine.sql`, `donnees_file_attente.sql`, `donnees_stocks.sql`, `donnees_avis.sql`. Les menus couvrent la semaine en cours et la suivante, quelle que soit la date.
3. Coller une fois `supabase/demo/journee_demo.sql` : la journée de démo se prépare ensuite seule toutes les heures en semaine (menus des 3 semaines à venir, services passés pointés, environ 200 réservations du jour, ticket « CJ · 0812 », avis de la veille). Jamais sur une vraie cantine.
4. Mettre `VITE_MODE_DEMO=true` pour les boutons « Essayer en un clic ».

## Limites connues

Le détail, classé par priorité, est dans [docs/RAPPORT_AUDIT.md](docs/RAPPORT_AUDIT.md). En bref : paiement réel prêt mais à tester avec un vrai compte CinetPay, pas de tableau de bord de groupe (une base par cantine), interface en français seulement.

## Licence et crédits

Logiciel propriétaire, tous droits réservés : voir [LICENSE](LICENSE). Bibliothèques tierces sous leurs propres licences libres (React, Supabase JS, Recharts, qrcode : MIT ; jsQR : Apache 2.0 ; Lucide : ISC ; polices Fraunces et Manrope : OFL).

Photos des plats Placali sauce gombo, Foutou sauce graine, Haricots rouges et riz blanc, Spaghetti à la viande, Alloco omelette et Riz gras au bœuf (`public/photos/`) : images générées par IA pour la démonstration, à remplacer par les photos réelles de la cantine.
