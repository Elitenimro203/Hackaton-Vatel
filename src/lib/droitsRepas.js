// Appels Supabase des droits repas : la règle de l'établissement (qui paie le repas du personnel) et le bilan du mois.
import { supabase } from './supabaseClient'
import { traduireErreur } from './authentification'

// payant : prix employé · offert : tout payé par l'établissement · plafonne : X repas offerts par mois · participation : part fixe
export const REGLES_REPAS = [
  { valeur: 'payant', titre: 'Prix employé', texte: 'L’employé paie le prix employé de chaque plat.' },
  { valeur: 'offert', titre: 'Offert', texte: 'L’établissement paie chaque repas. L’employé n’a rien à recharger.' },
  { valeur: 'plafonne', titre: 'Plafonné', texte: 'Un nombre de repas offerts par mois. Au-delà, l’employé paie le prix employé.' },
  { valeur: 'participation', titre: 'Participation', texte: 'L’employé paie une part fixe, l’établissement paie le reste.' },
]

// La règle en vigueur : { regle, repas_offerts_mois, part_employe, modifie_le } ou { erreur }
export async function chargerRegleRepas() {
  const { data, error } = await supabase.from('reglages_repas').select('regle, repas_offerts_mois, part_employe, modifie_le').maybeSingle()
  return { regle: data, erreur: error ? traduireErreur(error) : null }
}

// Admin : change la règle. Renvoie { erreur } (null si tout va bien).
export async function enregistrerRegleRepas(regle, repasOffertsMois, partEmploye) {
  const { data, error } = await supabase.rpc('enregistrer_regle_repas', {
    p_regle: regle,
    p_repas_offerts_mois: repasOffertsMois,
    p_part_employe: partEmploye,
  })
  if (error) return { erreur: traduireErreur(error) }
  return { erreur: data?.ok ? null : data?.message || 'Enregistrement impossible.' }
}

// Admin : repas des employés ce mois-ci { repas_employes, repas_offerts, part_hotel, part_employes }
export async function chargerBilanDroits() {
  const { data, error } = await supabase.rpc('bilan_droits_repas')
  return { bilan: data, erreur: error ? traduireErreur(error) : null }
}
