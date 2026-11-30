// Fonction serveur appelée par CinetPay (notify_url) à chaque changement d'un paiement.
// On vérifie la signature x-token si la clé secrète est fournie, puis on redemande le vrai statut à CinetPay avant de créditer.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { lireCorps, repondreErreur, verifierEtConfirmer } from './_cinetpay.js'
import { etablissementDeLaRequete } from './_etablissement.js'

// Ordre imposé par CinetPay pour calculer le jeton HMAC-SHA256
const CHAMPS_SIGNES = [
  'cpm_site_id', 'cpm_trans_id', 'cpm_trans_date', 'cpm_amount', 'cpm_currency', 'signature', 'payment_method',
  'cel_phone_num', 'cpm_phone_prefixe', 'cpm_language', 'cpm_version', 'cpm_payment_config', 'cpm_page_action',
  'cpm_custom', 'cpm_designation', 'cpm_error_message',
]

function signatureValide(cleSecrete, corps, jetonRecu) {
  if (!cleSecrete) return true
  const attendu = createHmac('sha256', cleSecrete)
    .update(CHAMPS_SIGNES.map((champ) => corps[champ] ?? '').join(''))
    .digest('hex')
  const recu = String(jetonRecu || '').toLowerCase()
  return recu.length === attendu.length && timingSafeEqual(Buffer.from(recu), Buffer.from(attendu))
}

export default async function handler(req, res) {
  // CinetPay teste l'adresse en GET : elle doit répondre 200
  if (req.method !== 'POST') return res.status(200).send('ok')
  try {
    const reglages = etablissementDeLaRequete(req)
    const corps = lireCorps(req)
    if (corps.cpm_site_id !== reglages.cinetpay_site_id || !corps.cpm_trans_id) {
      return res.status(400).send('notification inconnue')
    }
    if (!signatureValide(reglages.cinetpay_secret_key, corps, req.headers['x-token'])) return res.status(401).send('signature invalide')

    const statut = await verifierEtConfirmer(reglages, String(corps.cpm_trans_id))
    return res.status(200).send(statut)
  } catch (erreur) {
    return repondreErreur(res, erreur, 'paiement-notification')
  }
}
