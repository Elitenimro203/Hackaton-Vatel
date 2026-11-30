// Appels Supabase du comptoir (rôle cantine ou admin) : lire un ticket (par code ou par QR) sans le servir, avant de remettre le repas.
import { supabase } from './supabaseClient'
import { avecNomPropre } from './formatage'
import { traduireErreur } from './authentification'

// Renvoie { ticket, erreur } : ticket.resultat = 'a_remettre', 'deja_servi', 'pas_aujourdhui', 'inconnu' ou 'refuse'
export async function lireTicket(code) {
  const { data, error } = await supabase.rpc('lire_ticket', { p_code: code })
  if (error) return { ticket: null, erreur: traduireErreur(error) }
  return { ticket: avecNomPropre(data), erreur: null }
}

// Même lecture à partir du jeton contenu dans le QR du ticket (refuse aussi un ticket d'un autre jour ou déjà retiré)
export async function lireTicketParJeton(jeton) {
  const { data, error } = await supabase.rpc('lire_ticket_jeton', { p_jeton: jeton })
  if (error) return { ticket: null, erreur: traduireErreur(error) }
  return { ticket: avecNomPropre(data), erreur: null }
}
