// Ferme une fenêtre avec la touche Échap (clavier, lecteur d'écran), sauf pendant un envoi.
import { useEffect } from 'react'

export function useToucheEchap(onFermer, actif = true) {
  useEffect(() => {
    if (!actif || !onFermer) return undefined
    function surTouche(evenement) {
      if (evenement.key === 'Escape') onFermer()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [onFermer, actif])
}
