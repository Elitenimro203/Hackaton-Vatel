// Réglages de l'établissement : nom affiché et mode démonstration (lus dans .env), horaires du service de midi.
export const NOM_ETABLISSEMENT = import.meta.env.VITE_NOM_ETABLISSEMENT || 'Cantine Vatel · Vallon'

// Les boutons « Essayer en un clic » ne s'affichent que si VITE_MODE_DEMO vaut "true" (jamais chez un vrai client)
export const MODE_DEMO = import.meta.env.VITE_MODE_DEMO === 'true'

// Service de midi, du lundi au vendredi, heure d'Abidjan (UTC+0, sans heure d'été)
export const SERVICE = { debut: 12, fin: 14 }

export function serviceEnCours(maintenant = new Date()) {
  const jour = maintenant.getUTCDay()
  const heure = maintenant.getUTCHours()
  return jour >= 1 && jour <= 5 && heure >= SERVICE.debut && heure < SERVICE.fin
}
