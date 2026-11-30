// Mémoire des écrans déjà ouverts : on réaffiche tout de suite les dernières données, puis on les rafraîchit en silence.
const memoire = new Map()

export function lireMemoire(cle) {
  return memoire.get(cle)
}

export function ecrireMemoire(cle, valeur) {
  memoire.set(cle, valeur)
}

// À la déconnexion : rien ne doit rester pour le compte suivant
export function viderMemoire() {
  memoire.clear()
}
