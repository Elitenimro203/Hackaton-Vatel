// Suggestion « Pour toi cette semaine » d'À table : notes des plats (notes_des_plats) et choix du plat qui va le mieux à l'élève.
import { supabase } from './supabaseClient'
import { problemeDuPlat } from './allergenes'
import { formaterNomJour } from './formatage'
import { t } from './langue'

// Renvoie { [plat]: { note, nombre_avis, ma_note } } ; un objet vide si la fonction SQL manque (la carte est alors masquée)
export async function chargerNotesDesPlats() {
  const { data, error } = await supabase.rpc('notes_des_plats')
  if (error || !data) return {}
  return Object.fromEntries(data.map((ligne) => [ligne.plat, ligne]))
}

// « 4,5 »
function formaterNote(note) {
  return String(Math.round(Number(note) * 10) / 10).replace('.', ',')
}

// Parmi les plats encore ouverts des jours pas encore réservés, jamais un plat à risque pour le profil :
// d'abord un plat que l'élève a aimé (4 étoiles ou plus), sinon le mieux noté par tous (5 avis au moins).
// À score égal, le jour le plus proche gagne. Renvoie { menu, raison } ou null.
export function choisirSuggestion(menusOuverts, joursReserves, notes, profil) {
  let meilleur = null
  for (const menu of menusOuverts) {
    if (joursReserves.has(menu.jour) || problemeDuPlat(menu, profil)) continue
    const note = notes[menu.plat]
    if (!note) continue
    const aime = Number(note.ma_note) >= 4
    const score = aime ? 10 + Number(note.ma_note) : note.nombre_avis >= 5 ? Number(note.note) : 0
    if (score > 0 && (!meilleur || score > meilleur.score)) meilleur = { menu, note, aime, score }
  }
  if (!meilleur) return null

  const { menu, note, aime } = meilleur
  const raison = aime
    ? t('Tu lui as mis {note} étoiles : il revient {jour}.', { note: formaterNote(note.ma_note), jour: formaterNomJour(menu.jour) })
    : t('Noté {note} sur 5 par {nombre} convives, et sans risque pour ton profil.', { note: formaterNote(note.note), nombre: note.nombre_avis })
  return { menu, raison }
}
