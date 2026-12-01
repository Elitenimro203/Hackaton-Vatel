// Paiement Mobile Money réel (CinetPay) : mode de la cantine, démarrage et suivi d'un paiement par les fonctions serveur api/paiement-*.
import { supabase } from './supabaseClient'
import { t } from './langue'

const PARAMETRE_RETOUR = 'paiement'

// true tant que la cantine est en paiement simulé (réglage de la base, simulé par défaut)
export async function lirePaiementSimule() {
  const { data } = await supabase.from('reglages_etablissement').select('paiement_simule').maybeSingle()
  return data ? data.paiement_simule : true
}

async function appelerServeur(adresse, corps) {
  const { data } = await supabase.auth.getSession()
  const jeton = data.session?.access_token
  if (!jeton) return { erreur: t('Session expirée : reconnecte-toi.') }
  try {
    const reponse = await fetch(adresse, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${jeton}` },
      body: JSON.stringify(corps),
    })
    const resultat = await reponse.json().catch(() => ({}))
    return reponse.ok ? resultat : { erreur: resultat.erreur || 'Le paiement n’a pas pu démarrer. Réessaie.' }
  } catch {
    return { erreur: t('Pas de connexion internet. Vérifie ton réseau.') }
  }
}

// Renvoie { adresse_paiement } (page CinetPay où envoyer le navigateur) ou { erreur }
export function demarrerPaiementReel(idEleve, montant, operateur, numero) {
  return appelerServeur('/api/paiement-demarrer', { eleve_id: idEleve, montant, operateur, numero })
}

// Renvoie { statut: 'en_attente' | 'reussi' | 'echoue', montant } ou { erreur }
export function verifierPaiement(transactionId) {
  return appelerServeur('/api/paiement-verifier', { transaction_id: transactionId })
}

// Au retour de la page de paiement, l'adresse porte ?paiement=<identifiant>
export function transactionDeRetour() {
  return new URLSearchParams(window.location.search).get(PARAMETRE_RETOUR)
}

export function oublierTransactionDeRetour() {
  const adresse = new URL(window.location.href)
  adresse.searchParams.delete(PARAMETRE_RETOUR)
  window.history.replaceState(null, '', adresse.pathname + adresse.search + adresse.hash)
}
