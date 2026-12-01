// Hook useToast : affiche un message vert ou rouge pendant 3 secondes, un seul à la fois, avec une petite vibration (courte au succès, double à l'erreur).
import { useCallback, useEffect, useRef, useState } from 'react'
import Toast from './Toast'
import { vibrer } from '../lib/transitions'

const DUREE_TOAST = 3000

export function useToast() {
  const [message, setMessage] = useState(null)
  const minuteur = useRef(null)

  const afficherToast = useCallback((texte, type = 'succes') => {
    clearTimeout(minuteur.current)
    setMessage({ texte, type, cle: Date.now() })
    vibrer(type === 'erreur' ? [40, 60, 40] : 20)
    minuteur.current = setTimeout(() => setMessage(null), DUREE_TOAST)
  }, [])

  useEffect(() => () => clearTimeout(minuteur.current), [])

  return { toast: <Toast message={message} />, afficherToast }
}
