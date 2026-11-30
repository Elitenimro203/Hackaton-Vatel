// Fonction serveur : au retour de la page de paiement, le téléphone demande où en est son paiement.
// Le statut vient toujours de CinetPay, jamais du navigateur ; l'utilisateur ne peut vérifier que ses propres paiements.
import { clientSupabase, ErreurHttp, jetonDeLaRequete, lireCorps, repondreErreur, verifierEtConfirmer } from './_cinetpay.js'
import { etablissementDeLaRequete } from './_etablissement.js'

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') throw new ErreurHttp(405, 'Méthode non autorisée : utilise POST.')
    const reglages = etablissementDeLaRequete(req)
    const jeton = jetonDeLaRequete(req)
    const transactionId = String(lireCorps(req).transaction_id || '')

    // La RLS ne laisse lire que les paiements dont on est le payeur, l'élève ou l'admin
    const { data: paiement } = await clientSupabase(reglages, jeton)
      .from('paiements')
      .select('id, statut, montant')
      .eq('id', transactionId)
      .maybeSingle()
    if (!paiement) throw new ErreurHttp(404, 'Paiement introuvable.')

    const statut = paiement.statut === 'en_attente' ? await verifierEtConfirmer(reglages, paiement.id) : paiement.statut
    return res.status(200).json({ statut, montant: paiement.montant })
  } catch (erreur) {
    return repondreErreur(res, erreur, 'paiement-verifier')
  }
}
