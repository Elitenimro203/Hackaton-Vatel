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

// Le navigateur sait-il lire un QR avec la caméra ? (Chrome sur Android : oui ; sinon on garde le clavier)
export function scanDisponible() {
  return typeof window !== 'undefined' && 'BarcodeDetector' in window && Boolean(navigator.mediaDevices?.getUserMedia)
}
