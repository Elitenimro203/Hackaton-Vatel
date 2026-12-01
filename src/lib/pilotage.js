// Appels Supabase du tableau de bord admin : chiffres du mois, prévision, historique réservés/servis et favoris (tout est calculé en SQL).
import { supabase } from './supabaseClient'
import { traduireErreur } from './authentification'

// Bilan des 4 dernières semaines tiré de l'historique (même règle que chiffres_pilotage : 15 % de surplus évité,
// moins les repas réservés jamais retirés). Sert en début de mois, quand le compteur du mois est encore vide.
export function bilanQuatreSemaines(historique, prixMoyen = 1000, surplus = 0.15) {
  const reserves = historique.reduce((somme, jour) => somme + (jour.reserves || 0), 0)
  const servis = historique.reduce((somme, jour) => somme + (jour.servis || 0), 0)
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
