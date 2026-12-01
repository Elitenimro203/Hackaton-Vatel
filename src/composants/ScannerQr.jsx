// Scanner du comptoir : caméra arrière, viseur safran, lecture du QR (navigateur ou jsQR, voir lib/qr.js) ; renvoie le jeton de retrait du ticket.
import { useEffect, useRef, useState } from 'react'
import { creerLecteurQr, jetonDepuisQr } from '../lib/qr'
import Icone from './Icone'
import { t } from '../lib/langue'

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
    let lireQr = null

    async function lireUneImage() {
      if (arrete) return
      try {
        const textes = await lireQr(video.current)
        const jeton = textes.map(jetonDepuisQr).find(Boolean)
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
        lireQr = await creerLecteurQr()
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (arrete) {
          flux.getTracks().forEach((piste) => piste.stop())
          return
        }
        video.current.srcObject = flux
        await video.current.play()
        lireUneImage()
      } catch {
        if (!arrete) onImpossible('La caméra est refusée ou absente. Autorise-la dans les réglages du navigateur (icône à gauche de l’adresse), puis rouvre le Comptoir.')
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
      <video ref={video} className="scanner-video" muted playsInline aria-label={t('Image de la caméra')} />
      <p className="scanner-consigne">{reconnu ? t('QR reconnu') : t('Vise le QR du ticket')}</p>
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
          {t('Ticket lu')}
        </span>
      )}
    </div>
  )
}
