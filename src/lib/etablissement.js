// Réglages de l'établissement : quelle cantine (et quelle base Supabase) selon l'adresse, mode démonstration, horaires du service.
// Une seule appli en ligne peut servir plusieurs cantines : VITE_ETABLISSEMENTS associe chaque adresse à sa base.
// Exemple : {"plateau.cantijuste.ci":{"nom":"Cantine du Plateau","url":"https://xxx.supabase.co","cle":"clé publique"}}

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

export const NOM_ETABLISSEMENT = ETABLISSEMENT.nom

// Adresse à écrire pour exercer ses droits sur ses données (politique de confidentialité)
export const CONTACT_DONNEES = ETABLISSEMENT.contact || import.meta.env.VITE_CONTACT_DONNEES || ''

// Les boutons « Essayer en un clic » ne s'affichent que si VITE_MODE_DEMO vaut "true" (jamais chez un vrai client)
export const MODE_DEMO = import.meta.env.VITE_MODE_DEMO === 'true'

// Service de midi, du lundi au vendredi, heure d'Abidjan (UTC+0, sans heure d'été)
export const SERVICE = { debut: 12, fin: 14 }

export function serviceEnCours(maintenant = new Date()) {
  const jour = maintenant.getUTCDay()
  const heure = maintenant.getUTCHours()
  return jour >= 1 && jour <= 5 && heure >= SERVICE.debut && heure < SERVICE.fin
}
