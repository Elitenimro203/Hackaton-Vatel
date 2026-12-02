// Réglages de l'établissement : quelle cantine (et quelle base Supabase) selon l'adresse, mode démonstration, horaires du service.
// Une seule appli en ligne peut servir plusieurs cantines : VITE_ETABLISSEMENTS associe chaque adresse à sa base.
// Exemple : {"plateau.cantijuste.ci":{"nom":"Cantine du Plateau","url":"https://xxx.supabase.co","cle":"clé publique","type":"ecole"}}
// Hôtel : {"hotel.cantijuste.ci":{"nom":"…","url":"…","cle":"…","type":"personnel","theme":"maison","clarte":"clair","couleur":"#9A7638","logo":"https://…/logo.svg"}}

function lireEtablissements() {
  try {
    return JSON.parse(import.meta.env.VITE_ETABLISSEMENTS || '{}')
  } catch {
    return {}
  }
}

// Sans liste, ou pour une adresse absente de la liste : la base et le nom des variables simples de .env
const ETABLISSEMENT_PAR_DEFAUT = {
  nom: import.meta.env.VITE_NOM_ETABLISSEMENT || 'Cantine Vatel · Vallon',
  url: import.meta.env.VITE_SUPABASE_URL,
  cle: import.meta.env.VITE_SUPABASE_ANON_KEY,
}

const hote = typeof window === 'undefined' ? '' : window.location.hostname

export const ETABLISSEMENT = { ...ETABLISSEMENT_PAR_DEFAUT, ...lireEtablissements()[hote] }

// Les boutons « Essayer en un clic » ne s'affichent que si VITE_MODE_DEMO vaut "true" (jamais chez un vrai client)
export const MODE_DEMO = import.meta.env.VITE_MODE_DEMO === 'true'

// Type de restaurant : 'ecole' (élèves et parents) ou 'personnel' (restaurant du personnel d'un hôtel ou d'une entreprise).
// Réglé par établissement (champ "type" de VITE_ETABLISSEMENTS) ou par VITE_TYPE_ETABLISSEMENT ; en démo, choisi à l'accueil.
const CLE_VITRINE_DEMO = 'cantijuste-vitrine-demo'

function lireVitrineDemo() {
  if (!MODE_DEMO) return null
  try {
    return localStorage.getItem(CLE_VITRINE_DEMO)
  } catch {
    return null
  }
}

const vitrineDemo = lireVitrineDemo()
const typeChoisi = vitrineDemo || ETABLISSEMENT.type || import.meta.env.VITE_TYPE_ETABLISSEMENT

export const RESTAURANT_PERSONNEL = typeChoisi === 'personnel'

// Démo seulement : passe de l'école au restaurant du personnel (la page se recharge pour tout redessiner)
export function changerVitrineDemo(type) {
  try {
    localStorage.setItem(CLE_VITRINE_DEMO, type === 'personnel' ? 'personnel' : 'ecole')
  } catch {
    // Navigation privée : le choix ne peut pas être gardé
  }
  window.location.reload()
}

// Les mots qui changent selon le type de restaurant
export const MOTS = RESTAURANT_PERSONNEL
  ? { convive: 'collaborateur', convives: 'collaborateurs', Convive: 'Collaborateur', Convives: 'Collaborateurs' }
  : { convive: 'élève', convives: 'élèves', Convive: 'Élève', Convives: 'Élèves' }

const CLE_HABILLAGE_DEMO = 'cantijuste-habillage-demo'

// Thème visuel : 'appetit' (sombre et chaleureux, pour une école), 'maison' (noir, ivoire et or, formes arrondies)
// ou 'palace' (ivoire, marine et or, angles droits). Réglé par établissement (champ "theme") ou par VITE_THEME ;
// par défaut « Maison » au restaurant du personnel. L'ancien réglage « maison » + clarté « clair » donne « Palace ».
const clarteDemandee = lireHabillageDemo().clarte || ETABLISSEMENT.clarte || import.meta.env.VITE_CLARTE
const themeChoisi = ETABLISSEMENT.theme || import.meta.env.VITE_THEME || (RESTAURANT_PERSONNEL ? 'maison' : 'appetit')
const THEMES = ['appetit', 'maison', 'palace']

export const THEME =
  themeChoisi === 'maison' && clarteDemandee === 'clair' ? 'palace' : THEMES.includes(themeChoisi) ? themeChoisi : 'appetit'

// Photo d'accueil propre à chaque thème (salle du restaurant pour Maison et Palace)
export const PHOTO_ACCUEIL = { maison: '/photos/themes/maison/salle.jpg', palace: '/photos/themes/palace/salle.jpg' }[THEME] || '/photos/accueil.jpg'

// Marque blanche : nom, logo, couleur principale et clarté (sombre ou clair) propres à chaque client.
// Réglés par établissement (champs "logo", "couleur", "clarte") ou par VITE_LOGO_ETABLISSEMENT, VITE_COULEUR_PRINCIPALE, VITE_CLARTE.
// En démo, un habillage saisi à l'accueil (aux couleurs du prospect) passe devant, sur cet appareil seulement.

function lireHabillageDemo() {
  if (!MODE_DEMO) return {}
  try {
    return JSON.parse(localStorage.getItem(CLE_HABILLAGE_DEMO) || '{}')
  } catch {
    return {}
  }
}

export const HABILLAGE_DEMO = lireHabillageDemo()

// Démo seulement : enregistre l'habillage (ou l'efface avec null) et recharge la page
export function changerHabillageDemo(habillage) {
  try {
    if (habillage) localStorage.setItem(CLE_HABILLAGE_DEMO, JSON.stringify(habillage))
    else localStorage.removeItem(CLE_HABILLAGE_DEMO)
  } catch {
    // Navigation privée : l'habillage ne peut pas être gardé
  }
  window.location.reload()
}

const COULEUR_VALIDE = /^#[0-9a-f]{6}$/i
const ADRESSE_IMAGE_VALIDE = /^(https:\/\/|\/)\S+$/

function premiereValeur(...valeurs) {
  return valeurs.find((valeur) => typeof valeur === 'string' && valeur.trim())?.trim() || ''
}

const couleurChoisie = premiereValeur(HABILLAGE_DEMO.couleur, ETABLISSEMENT.couleur, import.meta.env.VITE_COULEUR_PRINCIPALE)
const logoChoisi = premiereValeur(HABILLAGE_DEMO.logo, ETABLISSEMENT.logo, import.meta.env.VITE_LOGO_ETABLISSEMENT)

// Couleur des boutons principaux (#RRGGBB), vide pour garder celle du thème
export const COULEUR_PRINCIPALE = COULEUR_VALIDE.test(couleurChoisie) ? couleurChoisie : ''

// Adresse du logo du client (https://… ou /fichier dans public), vide pour le logo CantiJuste
export const LOGO_ETABLISSEMENT = ADRESSE_IMAGE_VALIDE.test(logoChoisi) ? logoChoisi : ''

// 'clair' pour Palace, 'sombre' pour Appétit et Maison
export const CLARTE = THEME === 'palace' ? 'clair' : 'sombre'

const NOM_DEMO_PERSONNEL = 'Restaurant du personnel'

export const NOM_ETABLISSEMENT =
  premiereValeur(HABILLAGE_DEMO.nom) || (vitrineDemo === 'personnel' ? NOM_DEMO_PERSONNEL : ETABLISSEMENT.nom)

// Adresse à écrire pour exercer ses droits sur ses données (politique de confidentialité)
export const CONTACT_DONNEES = ETABLISSEMENT.contact || import.meta.env.VITE_CONTACT_DONNEES || ''

// Service de midi, du lundi au vendredi, heure d'Abidjan (UTC+0, sans heure d'été)
export const SERVICE = { debut: 12, fin: 14 }

export function serviceEnCours(maintenant = new Date()) {
  const jour = maintenant.getUTCDay()
  const heure = maintenant.getUTCHours()
  return jour >= 1 && jour <= 5 && heure >= SERVICE.debut && heure < SERVICE.fin
}
