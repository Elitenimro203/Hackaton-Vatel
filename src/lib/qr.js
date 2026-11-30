// Contenu du QR des tickets (« CJ1:<jeton de retrait> », sans montant ni donnée perso) et lecture de ce contenu au comptoir.

const PREFIXE = 'CJ1:'

export function contenuQr(jeton) {
  return `${PREFIXE}${jeton}`
}

// « CJ1:3f9c…(32 caractères) » → le jeton ; tout autre QR (y compris l'ancien « CJ:0812:… », trop facile à imiter) → null
export function jetonDepuisQr(texte) {
  const trouve = /^CJ1:([0-9a-f]{32})$/i.exec((texte || '').trim())
  return trouve ? trouve[1].toLowerCase() : null
}

// Pourquoi le scan est impossible ici (page non sécurisée, navigateur sans caméra), ou null s'il peut marcher
export function raisonScanIndisponible() {
  if (!window.isSecureContext) return 'Le scan demande une adresse sécurisée (https). Ouvre l’appli depuis son adresse en https.'
  if (!navigator.mediaDevices?.getUserMedia) return 'Ce navigateur ne donne pas accès à la caméra. Essaie Chrome ou Safari à jour.'
  return null
}

// Lecteur de QR : celui du navigateur quand il existe (Chrome Android, rapide), sinon jsQR chargée à la demande (iPhone, PC).
// Renvoie une fonction (video) => [textes lus].
export async function creerLecteurQr() {
  if ('BarcodeDetector' in window) {
    const detecteur = new window.BarcodeDetector({ formats: ['qr_code'] })
    return async (video) => (await detecteur.detect(video)).map((trouve) => trouve.rawValue)
  }
  const { default: jsQR } = await import('jsqr')
  const toile = document.createElement('canvas')
  const contexte = toile.getContext('2d', { willReadFrequently: true })
  return async (video) => {
    if (!video.videoWidth) return []
    toile.width = video.videoWidth
    toile.height = video.videoHeight
    contexte.drawImage(video, 0, 0)
    const image = contexte.getImageData(0, 0, toile.width, toile.height)
    const trouve = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
    return trouve ? [trouve.data] : []
  }
}
