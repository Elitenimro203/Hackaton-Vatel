// Outils partagés des fonctions de paiement (fichier en _ : Vercel n'en fait pas une adresse) : CinetPay, Supabase, erreurs.
// Clés lues seulement ici, côté serveur : CINETPAY_APIKEY, CINETPAY_SITE_ID, CINETPAY_SECRET_KEY, PAIEMENT_CLE_SERVEUR.
import { createClient } from '@supabase/supabase-js'

const API_CINETPAY = 'https://api-checkout.cinetpay.com/v2/payment'

// Erreur avec code HTTP et message en français, renvoyée telle quelle au navigateur
export class ErreurHttp extends Error {
  constructor(statut, message) {
    super(message)
    this.statut = statut
  }
}

export function lireCorps(req) {
  return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
}

// Client Supabase côté serveur avec la clé publique ; avec un jeton, il agit au nom de l'utilisateur (RLS)
export function clientSupabase(jeton) {
  const url = process.env.VITE_SUPABASE_URL
  const cleAnonyme = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !cleAnonyme) throw new ErreurHttp(500, 'Supabase n’est pas configuré sur le serveur.')
  return createClient(url, cleAnonyme, {
    global: jeton ? { headers: { Authorization: `Bearer ${jeton}` } } : {},
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function jetonDeLaRequete(req) {
  const entete = req.headers.authorization || ''
  const jeton = entete.startsWith('Bearer ') ? entete.slice(7).trim() : ''
  if (!jeton) throw new ErreurHttp(401, 'Connexion requise.')
  return jeton
}

function identifiantsCinetPay() {
  const apikey = process.env.CINETPAY_APIKEY
  const siteId = process.env.CINETPAY_SITE_ID
  if (!apikey || !siteId) throw new ErreurHttp(503, 'Le paiement en ligne n’est pas encore configuré.')
  return { apikey, site_id: siteId }
}

async function appelerCinetPay(chemin, corps) {
  let reponse
  try {
    reponse = await fetch(`${API_CINETPAY}${chemin}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'CantiJuste' },
      body: JSON.stringify({ ...identifiantsCinetPay(), ...corps }),
    })
  } catch {
    throw new ErreurHttp(502, 'Le service de paiement ne répond pas. Réessayez.')
  }
  return reponse.json().catch(() => ({}))
}

// Crée la transaction chez CinetPay et renvoie l'adresse de la page de paiement
export async function creerTransaction(transaction) {
  const reponse = await appelerCinetPay('', { currency: 'XOF', channels: 'MOBILE_MONEY', lang: 'fr', ...transaction })
  if (reponse.code !== '201' || !reponse.data?.payment_url) {
    throw new ErreurHttp(502, 'Le service de paiement a refusé la demande. Réessayez plus tard.')
  }
  return reponse.data.payment_url
}

// Demande le vrai statut à CinetPay (jamais celui envoyé par le navigateur), puis le confirme dans la base
export async function verifierEtConfirmer(transactionId) {
  const cle = process.env.PAIEMENT_CLE_SERVEUR
  if (!cle) throw new ErreurHttp(503, 'Le paiement en ligne n’est pas encore configuré.')

  const reponse = await appelerCinetPay('/check', { transaction_id: transactionId })
  const donnees = reponse.data || {}
  const { data: statut, error } = await clientSupabase().rpc('confirmer_paiement', {
    p_cle: cle,
    p_transaction_id: transactionId,
    p_statut: donnees.status || 'EN_ATTENTE',
    p_montant: Number.parseInt(donnees.amount, 10) || null,
    p_moyen: donnees.payment_method || null,
  })
  if (error) throw new ErreurHttp(500, 'Impossible d’enregistrer le paiement.')
  return statut
}

// Marque un paiement échoué quand CinetPay a refusé de le créer
export async function marquerEchoue(transactionId) {
  const cle = process.env.PAIEMENT_CLE_SERVEUR
  if (!cle) return
  await clientSupabase().rpc('confirmer_paiement', {
    p_cle: cle,
    p_transaction_id: transactionId,
    p_statut: 'REFUSED',
    p_montant: null,
  })
}

// Adresse publique de l'appli, pour le retour après paiement et la notification de CinetPay
export function adresseAppli() {
  if (process.env.URL_APPLI) return process.env.URL_APPLI.replace(/\/$/, '')
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  throw new ErreurHttp(500, 'Adresse de l’appli inconnue : renseigner URL_APPLI.')
}

// Réponse d'erreur commune : message en français, aucune trace technique pour le navigateur
export function repondreErreur(res, erreur, nomFonction) {
  if (erreur instanceof ErreurHttp) return res.status(erreur.statut).json({ erreur: erreur.message })
  if (erreur instanceof SyntaxError) return res.status(400).json({ erreur: 'Requête illisible (JSON attendu).' })
  console.error(`${nomFonction} :`, erreur?.name, erreur?.message)
  return res.status(500).json({ erreur: 'Erreur interne du serveur de paiement.' })
}
