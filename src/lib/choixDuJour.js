// Combien d'élèves ont déjà choisi chaque plat d'un jour (fonction choix_du_jour) : des nombres seulement, jamais de nom.
import { supabase } from './supabaseClient'
import { t } from './langue'

// Renvoie { [idMenu]: nombre } ; un objet vide si le patch SQL n'est pas encore collé (le compteur est alors masqué)
export async function chargerChoixDuJour(jour) {
  const { data, error } = await supabase.rpc('choix_du_jour', { p_jour: jour })
  if (error || !data) return {}
  return Object.fromEntries(data.map((ligne) => [ligne.menu_id, ligne.nombre]))
}

// « 38 l'ont choisi » ; rien sous 3 pour ne pas montrer un plat boudé
export function formaterChoix(nombre) {
  if (!nombre || nombre < 3) return null
  return t('{nombre} l’ont choisi', { nombre })
}
