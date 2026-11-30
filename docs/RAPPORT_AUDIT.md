# Audit avant mise en vente · 30 novembre 2026

Audit de CantiJuste du point de vue d'un acheteur (école, groupe scolaire, entreprise, ou éditeur qui rachète le code) : sécurité, qualité du code, robustesse, accessibilité, cohérence du design. L'audit du hackathon (25/11) reste dans l'historique Git.

**Méthode** : lint et build ; `schema.sql` et tous les `donnees_*.sql` exécutés deux fois de suite sur un Postgres 16 qui imite Supabase (rôles `anon` / `authenticated`, `auth.uid()`) ; contrôle automatique des tables sans RLS, des fonctions `security definer` sans `search_path` ou appelables sans connexion ; tentatives d'attaque en tant qu'élève connecté ; page d'accueil vérifiée à 360 px.

## 1. Corrigé dans cette version

| # | Constat | Gravité | Correction |
| --- | --- | --- | --- |
| 1 | **Argent créé sans paiement** : tout élève connecté pouvait appeler `recharger_mobile_money` depuis la console du navigateur et se créditer 50 000 F, autant de fois qu'il voulait. Acceptable pour une démo, rédhibitoire chez un client. | Critique | Table `reglages_etablissement` avec `paiement_simule`. À `false`, la fonction refuse toute recharge (« Rechargez au guichet »). Testé : recharge acceptée puis refusée ; un élève ne peut pas modifier le réglage. |
| 2 | **Démo périmée** : les menus étaient datés du 23/11 au 04/12/2026. À partir du 05/12, la démo montrait une semaine vide. | Fort (vente) | Dates calculées le jour du lancement : semaine en cours et suivante. Les 7 scripts de démo passent deux fois sans erreur. |
| 3 | **Connexion démo en un clic visible en production**, avec le mot de passe affiché. | Fort | Affichée seulement si `VITE_MODE_DEMO=true`. |
| 4 | **Nom « Cantine Vatel · Vallon » écrit en dur** à 6 endroits, plus « Hackathon Vatel 2026 » en pied de page et `@vatel.ci` dans les exemples d'e-mail. Impossible de livrer à un autre client sans toucher au code, et la marque appartient à un tiers. | Fort (vente) | `VITE_NOM_ETABLISSEMENT` (fichier `src/lib/etablissement.js`) ; exemples neutres. |
| 5 | **Téléphone partagé** : le cache hors ligne gardait les réponses du compte précédent après déconnexion. | Moyen | Cache vidé à la déconnexion. |
| 6 | **Tout le code chargé d'un bloc** (1,1 Mo) : un élève téléchargeait les graphiques et les 6 écrans admin, lent sur un petit Android en 3G. | Moyen | Chargement par rôle puis par onglet admin : 485 Ko pour un élève, plus d'avertissement de taille au build. |
| 7 | Badge « ● Cantine ouverte » toujours vert, même le dimanche à minuit. | Moyen (crédibilité) | « Service en cours » / « Hors service » selon l'heure d'Abidjan. |
| 8 | Une donnée de démo (rôle du compte comptoir) dans `schema.sql`. | Faible | Déplacée dans `donnees_demo.sql`. |
| 9 | 4 fenêtres ne se fermaient pas avec Échap (clavier, lecteur d'écran). | Faible | Petit hook `useToucheEchap`. |
| 10 | Rôle inconnu = écran blanc. | Faible | Message clair. |
| 11 | README orienté jury, pas de licence. | Fort (vente) | README pour un acheteur (installation, variables, mise en service chez un client), licence propriétaire. |

## 2. Vérifié et solide

- **RLS sur les 15 tables**, aucune fonction `security definer` sans `search_path`, aucune appelable sans être connecté.
- Un élève ne peut changer ni son solde, ni son rôle, ni son tarif, ni le profil d'un autre ; `crediter` refuse un non-admin. Le rôle demandé à l'inscription ne peut jamais être admin.
- Clé Claude uniquement côté serveur, rôle admin vérifié avant chaque appel, aucune trace d'erreur renvoyée au navigateur.
- Lint à 0, aucun `console.log` dans `src/`, aucun style en ligne, en-tête d'une ligne sur chaque fichier.
- Accueil à 360 px : aucun débordement, aucune erreur dans la console.

## 3. Ce qui reste, et pourquoi

| Restant | Pourquoi pas maintenant |
| --- | --- |
| **Paiement Mobile Money réel** | Intégration CinetPay faite (chantier 1). Reste à la tester avec un vrai compte marchand : le bac à sable de CinetPay est annoncé indisponible. |
| **Type élève / employé déclaré par l'utilisateur** | Réglé par l'inscription contrôlée (chantier 3), à activer par chaque cantine. |
| **Gestion de l'équipe** (donner le rôle admin ou comptoir) | Se fait en SQL. Un écran est simple, mais touche aux droits : à valider avant. |
| **Données personnelles** (allergies d'enfants) | Consentement, politique, suppression du compte faits (chantier 5). Restent : faire relire la politique par un juriste, déclarer le traitement à l'ARTCI (loi 2013-450), décider du consentement parental pour les moins de 18 ans. |
| **Photos des plats** | 6 plats sur 11 sans photo ; l'origine des photos existantes est à vérifier avant toute vente (droits). |
| **Dépôt GitHub public** | Le code est lisible par tous. Le passer en privé avant de démarcher est une décision du propriétaire. |
| **Tests automatisés** | 43 tests SQL des fonctions d'argent et de sécurité, lancés par GitHub Actions (chantier 5). Pas encore de tests de l'interface. |
| Multi-langue, notifications push | Bonus, sans impact sur une première vente en Côte d'Ivoire. |

## 4. Les 5 chantiers qui augmentent le plus la valeur de revente

1. ✅ *Fait (CinetPay).* **Paiement réel par agrégateur** (Wave, Orange Money, MTN via CinetPay ou équivalent) avec webhook côté serveur. C'est la condition pour qu'une école l'utilise vraiment, et la base d'un revenu par transaction.
2. ✅ *Fait (une base par cantine, une seule appli).* **Multi-établissements** : une seule installation pour plusieurs cantines (colonne `etablissement_id` + RLS par établissement, admin de groupe). Transforme un projet « une école » en produit SaaS vendable à un groupe ou à un prestataire de restauration.
3. ✅ *Fait.* **Inscription contrôlée** : import de la liste des élèves et employés par l'établissement (CSV), tarifs par catégorie, code d'activation. Supprime la fraude au tarif et le travail de saisie.
4. ✅ *Fait (journal, synthèse, relevé employés).* **Export comptable et facturation** : journal des encaissements et remboursements, rapprochement Mobile Money, facture mensuelle employeur pour les repas des employés. C'est ce que demande un intendant ou un DAF.
5. ✅ *Fait (à faire relire par un juriste).* **Conformité données personnelles et tests** : page de confidentialité, consentement parental, suppression de compte, tests automatiques des fonctions d'argent. Lève les objections d'un acheteur sérieux au moment de la vérification.
