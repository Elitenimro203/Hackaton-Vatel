// Scanner du comptoir : caméra arrière, viseur safran, lecture du QR par le navigateur (BarcodeDetector) ; renvoie le jeton de retrait du ticket.
import { useEffect, useRef, useState } from 'react'
import { jetonDepuisQr } from '../lib/qr'
import Icone from './Icone'

const PAUSE_ENTRE_LECTURES = 250
// Le même QR resté devant la caméra n'est relu qu'après ce délai (évite de relire en boucle un ticket refusé)
const DELAI_MEME_CODE = 4000

// derniereLecture : ref gardée par l'écran parent, pour ne pas rouvrir un ticket qu'on vient de fermer
export default function ScannerQr({ actif, derniereLecture, onJeton, onImpossible }) {
  const video = useRef(null)
  const [reconnu, setReconnu] = useState(false)

  useEffect(() => {
    if (!actif) return undefined
    let flux = null
    let minuteur = null
    let arrete = false
    const detecteur = new window.BarcodeDetector({ formats: ['qr_code'] })

    async function lireUneImage() {
      if (arrete) return
      try {
        const trouves = await detecteur.detect(video.current)
        const jeton = trouves.map((trouve) => jetonDepuisQr(trouve.rawValue)).find(Boolean)
        const dejaLu = jeton === derniereLecture.current.jeton && Date.now() - derniereLecture.current.moment < DELAI_MEME_CODE
        if (jeton && !dejaLu) {
          derniereLecture.current = { jeton, moment: Date.now() }
          navigator.vibrate?.(60)
          setReconnu(true)
          onJeton(jeton)
          return
        }
      } catch {
        // Image pas encore prête : on réessaie au tour suivant
      }
      minuteur = setTimeout(lireUneImage, PAUSE_ENTRE_LECTURES)
    }

    async function demarrer() {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (arrete) return
        video.current.srcObject = flux
        await video.current.play()
        lireUneImage()
      } catch {
        if (!arrete) onImpossible('Caméra indisponible ou refusée. Tape le code à la main.')
      }
    }

    setReconnu(false)
    demarrer()
    return () => {
      arrete = true
      clearTimeout(minuteur)
      flux?.getTracks().forEach((piste) => piste.stop())
    }
  }, [actif, derniereLecture, onJeton, onImpossible])

  return (
    <div className={reconnu ? 'scanner scanner-reconnu' : 'scanner'}>
      <video ref={video} className="scanner-video" muted playsInline aria-label="Image de la caméra" />
      <p className="scanner-consigne">{reconnu ? 'QR reconnu' : 'Vise le QR du ticket'}</p>
      <div className="viseur" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        {!reconnu && <span className="viseur-ligne" />}
      </div>
      {reconnu && (
        <span className="badge badge-succes scanner-badge">
          <Icone nom="coche" />
          Ticket lu
        </span>
      )}
    </div>
  )
}
