// Onglet Comptoir du rôle cantine : on scanne le QR du ticket (ou on tape le code), la carte de remise montre le convive et ses allergies, on remet, « Bon appétit ».
import { useCallback, useEffect, useRef, useState } from 'react'
import { lireTicket, lireTicketParJeton } from '../lib/comptoir'
import { raisonScanIndisponible } from '../lib/qr'
import { chargerCommandesDuJour, servirRepas } from '../lib/service'
import { dateDuJour, formaterCodeRetrait, formaterDate, formaterHeure, HORAIRE_SERVICE } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import ClavierCode from '../composants/ClavierCode'
import ZoneScan from '../composants/ZoneScan'
import CarteRemise from '../composants/CarteRemise'
import RemiseConfirmee from '../composants/RemiseConfirmee'
import ChiffreAnime from '../composants/ChiffreAnime'
import Icone from '../composants/Icone'
import { serviceEnCours } from '../lib/etablissement'
import { t } from '../lib/langue'

// Ticket lu mais pas à remettre : le message affiché sous les cases
function messageRefus(ticket) {
  if (ticket.resultat === 'deja_servi') {
    return ticket.servie_le
      ? t('{code} déjà servi à {heure}.', { code: formaterCodeRetrait(ticket.code_retrait), heure: formaterHeure(ticket.servie_le) })
      : t('{code} déjà servi.', { code: formaterCodeRetrait(ticket.code_retrait) })
  }
  if (ticket.resultat === 'pas_aujourdhui') return t('Ce ticket est pour {jour}.', { jour: formaterDate(ticket.jour) })
  if (ticket.resultat === 'inconnu' && ticket.code_retrait) return t('{code} : code inconnu. Vérifie avec le convive.', { code: formaterCodeRetrait(ticket.code_retrait) })
  return ticket.message
}

export default function Comptoir({ afficherToast }) {
  const [code, setCode] = useState('')
  const [ticket, setTicket] = useState(null)
  const [refus, setRefus] = useState(null)
  const [servi, setServi] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [compteurs, setCompteurs] = useState({ servis: 0, total: 0 })
  const derniereLecture = useRef({ jeton: null, moment: 0 })
  const [raisonSansScan, setRaisonSansScan] = useState(raisonScanIndisponible)
  const [mode, setMode] = useState(() => (raisonScanIndisponible() ? 'clavier' : 'scanner'))

  const chargerCompteurs = useCallback(async () => {
    const { commandes } = await chargerCommandesDuJour(dateDuJour())
    setCompteurs({ servis: commandes.filter((commande) => commande.statut === 'servie').length, total: commandes.length })
  }, [])

  useEffect(() => {
    chargerCompteurs()
  }, [chargerCompteurs])

  useTempsReel('reservations', chargerCompteurs)

  // Même suite pour le code tapé et pour le QR scanné : carte de remise, ou refus sous les cases
  const afficherLecture = useCallback(async (lecture) => {
    setRefus(null)
    setEnCours(true)
    const resultat = await lecture()
    setEnCours(false)
    if (resultat.erreur) {
      afficherToast(resultat.erreur, 'erreur')
      setCode('')
      return
    }
    if (resultat.ticket.resultat === 'a_remettre') {
      setTicket(resultat.ticket)
    } else {
      setRefus(messageRefus(resultat.ticket))
      setCode('')
    }
  }, [afficherToast])

  const lireCode = useCallback((codeComplet) => afficherLecture(() => lireTicket(codeComplet)), [afficherLecture])
  const lireQr = useCallback((jeton) => afficherLecture(() => lireTicketParJeton(jeton)), [afficherLecture])

  // Caméra refusée ou absente : la raison reste affichée sous « Scanner », et on passe au clavier
  const scanImpossible = useCallback((message) => {
    setRaisonSansScan(message)
    setMode('clavier')
  }, [])

  async function remettre() {
    setEnCours(true)
    const reponse = await servirRepas(ticket.code_retrait)
    setEnCours(false)
    if (reponse.erreur || !reponse.resultat.ok) {
      afficherToast(reponse.erreur || reponse.resultat.message, 'erreur')
      return
    }
    setServi(ticket)
    setTicket(null)
    chargerCompteurs()
  }

  const recommencer = useCallback(() => {
    setServi(null)
    setTicket(null)
    setRefus(null)
    setCode('')
  }, [])

  if (servi) {
    return <RemiseConfirmee ticket={servi} servis={compteurs.servis} total={compteurs.total} onSuivant={recommencer} />
  }

  if (ticket) {
    return <CarteRemise ticket={ticket} enCours={enCours} onRemettre={remettre} onAnnuler={recommencer} />
  }

  return (
    <section className="pile comptoir-accueil">
      <div className="espace-entre">
        <span className="surtitre">{t('Comptoir')}</span>
        {serviceEnCours() ? (
          <span className="badge badge-succes">{t('Service en cours')} · {HORAIRE_SERVICE}</span>
        ) : (
          <span className="badge badge-neutre">{t('Hors service')} · {HORAIRE_SERVICE}</span>
        )}
      </div>
      <div>
        <h1 className="admin-titre">{t('Ton code, s’il te plaît')}</h1>
        <p className="aide">
          {mode === 'scanner'
            ? t('Scanne le QR du ticket : la carte du convive s’ouvre toute seule.')
            : t('Tape les 4 chiffres du ticket : la carte du convive s’ouvre toute seule.')}
        </p>
      </div>

      <div className="segment" role="group" aria-label={t('Façon de lire le ticket')}>
        <button type="button" className={mode === 'scanner' ? 'segment-option actif' : 'segment-option'} aria-pressed={mode === 'scanner'} onClick={() => setMode('scanner')}>
          <Icone nom="qr" />
          {t('Scanner')}
        </button>
        <button type="button" className={mode === 'clavier' ? 'segment-option actif' : 'segment-option'} aria-pressed={mode === 'clavier'} onClick={() => setMode('clavier')}>
          <Icone nom="clavier" />
          {t('Taper le code')}
        </button>
      </div>

      {refus && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="croix-ronde" />
          <div>
            <strong>{t('Pas de repas à remettre')}</strong>
            <p>{refus}</p>
          </div>
        </div>
      )}

      {mode === 'scanner' ? (
        <ZoneScan
          raison={raisonSansScan}
          actif={!enCours}
          derniereLecture={derniereLecture}
          onJeton={lireQr}
          onImpossible={scanImpossible}
          onTaperCode={() => setMode('clavier')}
        />
      ) : (
        <ClavierCode code={code} onChange={setCode} onComplet={lireCode} desactive={enCours} erreur={Boolean(refus)} />
      )}

      <div className="grille-chiffres">
        <div className="chiffre">
          <span className="chiffre-nombre"><ChiffreAnime valeur={compteurs.servis} /></span>
          <span className="chiffre-libelle">{t('repas remis')}</span>
        </div>
        <div className="chiffre chiffre-safran">
          <span className="chiffre-nombre"><ChiffreAnime valeur={compteurs.total - compteurs.servis} /></span>
          <span className="chiffre-libelle">{t('encore attendus')}</span>
        </div>
      </div>
    </section>
  )
}
