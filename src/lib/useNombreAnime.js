// Hook useNombreAnime : quand une valeur change, le chiffre affiché défile de l'ancienne à la nouvelle (0,6 s), sauf si le mouvement est réduit.
import { useEffect, useRef, useState } from 'react'

const DUREE = 600

const mouvementReduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function useNombreAnime(valeur) {
  const cible = Number(valeur) || 0
  const [affiche, setAffiche] = useState(cible)
  const precedent = useRef(cible)

  useEffect(() => {
    const depart = precedent.current
    precedent.current = cible
    if (depart === cible || mouvementReduit()) {
      setAffiche(cible)
      return undefined
    }
    let image = null
    const debut = performance.now()
    function avancer(maintenant) {
      const t = Math.min(1, (maintenant - debut) / DUREE)
      // Départ rapide, arrivée douce
      const adouci = 1 - (1 - t) ** 3
      setAffiche(Math.round(depart + (cible - depart) * adouci))
      if (t < 1) image = requestAnimationFrame(avancer)
    }
    image = requestAnimationFrame(avancer)
    return () => cancelAnimationFrame(image)
  }, [cible])

  return affiche
}
