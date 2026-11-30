// Transitions entre écrans (View Transitions API, sans bibliothèque) et petite vibration de succès ; rien ne se passe si le téléphone ne les gère pas.
import { flushSync } from 'react-dom'

const mouvementReduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Change d'écran avec un fondu ; imageSource (facultative) est la photo touchée, qui « s'envole » vers la photo de la fiche
export function changerEcran(miseAJour, imageSource = null) {
  if (!document.startViewTransition || mouvementReduit()) {
    miseAJour()
    return
  }
  imageSource?.classList.add('vt-photo')
  const transition = document.startViewTransition(() => flushSync(miseAJour))
  transition.finished.finally(() => imageSource?.classList.remove('vt-photo'))
}

// Vibration courte au succès d'une action (réservation)
export function vibrer(duree = 20) {
  if (!mouvementReduit()) navigator.vibrate?.(duree)
}
