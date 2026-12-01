// Appels Supabase du tableau de bord admin : chiffres du mois, prévision, historique réservés/servis et favoris (tout est calculé en SQL).
import { supabase } from './supabaseClient'
import { traduireErreur } from './authentification'

// Poids moyen d'une portion servie (riz, sauce et accompagnement), pour dire le gaspillage évité en kilos
export const POIDS_PORTION_KG = 0.35

// « 41 kg » : repas évités convertis en kilos de nourriture, arrondis au kilo
export function kilosEvites(repas) {
  return Math.round((repas || 0) * POIDS_PORTION_KG)
}

// Jours du graphique et des bilans : seulement les services pointés au comptoir (un jour non pointé n'est pas du gaspillage)
export function joursPointes(historique) {
  return historique.filter((jour) => jour.pointe !== false)
}

// Bilan des 4 dernières semaines tiré de l'historique (même règle que chiffres_pilotage : 15 % de surplus évité,
// moins les repas réservés jamais retirés). Sert en début de mois, quand le compteur du mois est encore vide.
export function bilanQuatreSemaines(historique, prixMoyen = 1000, surplus = 0.15) {
  const jours = joursPointes(historique)
  const reserves = jours.reduce((somme, jour) => somme + (jour.reserves || 0), 0)
  const servis = jours.reduce((somme, jour) => somme + (jour.servis || 0), 0)
  if (reserves === 0) return null
  const repasEvites = Math.max(0, Math.round(surplus * servis - (reserves - servis)))
  return {
    repasEvites,
    nonRetires: reserves - servis,
    fcfaEvites: repasEvites * prixMoyen,
    tauxGaspillage: Math.round((1000 * (reserves - servis)) / reserves) / 10,
  }
}

// Charge les 4 blocs du tableau de bord en parallèle.
// Renvoie { chiffres, prevision, historique, favoris, erreur } ; chiffres vaut null si la base ne renvoie rien.
export async function chargerTableauDeBord() {
  const [chiffres, prevision, historique, favoris] = await Promise.all([
    supabase.rpc('chiffres_pilotage'),
    supabase.rpc('prevision_semaine'),
    supabase.rpc('historique_service', { p_semaines: 4 }),
    supabase.rpc('favoris_cantine', { p_limite: 3 }),
  ])
  const premiereErreur = [chiffres, prevision, historique, favoris].find((reponse) => reponse.error)?.error

  return {
    chiffres: chiffres.data?.[0] ?? null,
    prevision: prevision.data || [],
    historique: historique.data || [],
    favoris: favoris.data || [],
    erreur: premiereErreur ? traduireErreur(premiereErreur) : null,
  }
}
