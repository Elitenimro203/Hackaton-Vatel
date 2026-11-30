// Réglages serveur de la cantine qui appelle (fichier en _ : Vercel n'en fait pas une adresse).
// Une seule appli peut servir plusieurs cantines, chacune avec sa base Supabase et son compte CinetPay :
// ETABLISSEMENTS_SERVEUR associe chaque adresse à ses réglages. Sans elle, les variables simples servent une seule cantine.
// Exemple : {"plateau.cantijuste.ci":{"supabase_url":"…","supabase_cle":"…","cinetpay_apikey":"…","cinetpay_site_id":"…",
//            "cinetpay_secret_key":"…","paiement_cle_serveur":"…"}}
// Une adresse falsifiée ne donne rien : le jeton de session d'une base n'est pas reconnu par une autre.

function lireEtablissements() {
  try {
    return JSON.parse(process.env.ETABLISSEMENTS_SERVEUR || '{}')
  } catch {
    return {}
  }
}

function reglagesParDefaut() {
  return {
    supabase_url: process.env.VITE_SUPABASE_URL,
    supabase_cle: process.env.VITE_SUPABASE_ANON_KEY,
    cinetpay_apikey: process.env.CINETPAY_APIKEY,
    cinetpay_site_id: process.env.CINETPAY_SITE_ID,
    cinetpay_secret_key: process.env.CINETPAY_SECRET_KEY,
    paiement_cle_serveur: process.env.PAIEMENT_CLE_SERVEUR,
    url_appli: process.env.URL_APPLI,
  }
}

// Renvoie les réglages de la cantine servie à cette adresse (Host de la requête)
export function etablissementDeLaRequete(req) {
  const hote = String(req.headers.host || '').split(':')[0].toLowerCase()
  const propres = lireEtablissements()[hote]
  if (!propres) return reglagesParDefaut()
  return { url_appli: `https://${hote}`, ...propres }
}
