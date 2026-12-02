// Onglet Comptoir du rôle cantine : on scanne le QR du ticket (ou on tape le code), le ticket lu s'affiche avec ses allergies, on remet ; à droite, les convives attendus maintenant.
import { useCallback, useEffect, useRef, useState } from 'react'
import { lireTicket, lireTicketParJeton } from '../lib/comptoir'
import { raisonScanIndisponible } from '../lib/qr'
import { chargerCommandesDuJour, servirRepas } from '../lib/service'
import { dateDuJour, formaterCodeRetrait, formaterCreneau, formaterDate, formaterHeure, HORAIRE_SERVICE } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import ClavierCode from '../composants/ClavierCode'
import ZoneScan from '../composants/ZoneScan'
import CarteRemise from '../composants/CarteRemise'
import RemiseConfirmee from '../composants/RemiseConfirmee'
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

const ATTENDUS_AFFICHES = 5

// Les convives pas encore servis, dans l'ordre de leur créneau de passage
function convivesAttendus(commandes) {
  return commandes
    .filter((commande) => commande.statut !== 'servie')
    .sort((a, b) => (a.creneau || '99').localeCompare(b.creneau || '99') || a.nom.localeCompare(b.nom))
}

export default function Comptoir({ afficherToast }) {
  const [code, setCode] = useState('')
  const [ticket, setTicket] = useState(null)
  const [refus, setRefus] = useState(null)
  const [servi, setServi] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [commandes, setCommandes] = useState([])
  const derniereLecture = useRef({ jeton: null, moment: 0 })
  const [raisonSansScan, setRaisonSansScan] = useState(raisonScanIndisponible)
  const [mode, setMode] = useState(() => (raisonScanIndisponible() ? 'clavier' : 'scanner'))

  const chargerCompteurs = useCallback(async () => {
    const resultat = await chargerCommandesDuJour(dateDuJour())
    setCommandes(resultat.commandes)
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

  // Caméra autorisée entre-temps (ou branchée) : on retente le scan ; sinon la raison reste affichée
  function reessayerScan() {
    const raison = raisonScanIndisponible()
    setRaisonSansScan(raison)
    if (raison) afficherToast(t(raison), 'erreur')
    else setMode('scanner')
  }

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

  const servis = commandes.filter((commande) => commande.statut === 'servie').length
  const attendus = convivesAttendus(commandes)
  const creneauEnCours = attendus.find((commande) => commande.creneau)?.creneau
  const scanPossible = !raisonSansScan

  let zoneTicket = (
    <div className="comptoir-ticket-vide">
      <Icone nom="qr" />
      <strong>{t('En attente d’un ticket')}</strong>
      <p className="aide">{t('Le convive, son plat et ses allergies s’affichent ici dès la lecture.')}</p>
    </div>
  )
  if (servi) zoneTicket = <RemiseConfirmee ticket={servi} servis={servis} total={commandes.length} onSuivant={recommencer} />
  else if (ticket) zoneTicket = <CarteRemise ticket={ticket} enCours={enCours} onRemettre={remettre} onAnnuler={recommencer} />

  return (
    <section className={ticket || servi ? 'pile comptoir-accueil comptoir-avec-ticket' : 'pile comptoir-accueil'}>
      <header className="comptoir-entete">
        <div className="espace-entre">
          <span className="surtitre">{t('Comptoir · service du midi')}</span>
          {serviceEnCours() ? (
            <span className="badge badge-succes">{t('Service en cours')} · {HORAIRE_SERVICE}</span>
          ) : (
            <span className="badge badge-neutre">{t('Hors service')} · {HORAIRE_SERVICE}</span>
          )}
        </div>
        <h1 className="admin-titre">{t('Un scan, une assiette.')}</h1>
        <p className="aide">
          {mode === 'scanner'
            ? t('Le convive présente son QR à la caméra : le ticket s’affiche avec ses allergies. Sans téléphone, on tape ses 4 chiffres.')
            : t('Tape les 4 chiffres du ticket : le convive, son plat et ses allergies s’affichent tout seuls.')}
        </p>
      </header>

      <div className="comptoir-grille">
        <div className="pile comptoir-lecture">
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
              actif={!enCours && !ticket && !servi}
              derniereLecture={derniereLecture}
              onJeton={lireQr}
              onImpossible={scanImpossible}
              onTaperCode={() => setMode('clavier')}
            />
          ) : (
            <ClavierCode code={code} onChange={setCode} onComplet={lireCode} desactive={enCours || Boolean(ticket)} erreur={Boolean(refus)} />
          )}

          {mode === 'scanner' && scanPossible && (
            <button type="button" className="btn btn-secondaire" onClick={() => setMode('clavier')}>
              <Icone nom="clavier" />
              {t('Pas de téléphone ? Taper les 4 chiffres')}
            </button>
          )}
          {mode === 'clavier' && (
            scanPossible ? (
              <button type="button" className="btn btn-secondaire" onClick={() => setMode('scanner')}>
                <Icone nom="qr" />
                {t('Revenir au scan du QR')}
              </button>
            ) : (
              <div className="pile-serree">
                <p className="mention">{t(raisonSansScan)}</p>
                <button type="button" className="btn btn-secondaire" onClick={reessayerScan}>
                  <Icone nom="qr" />
                  {t('Réessayer le scan du QR')}
                </button>
              </div>
            )
          )}
        </div>

        <div className="comptoir-ticket">{zoneTicket}</div>

        <aside className="carte comptoir-attendus" aria-label={t('Attendus maintenant')}>
          <div className="espace-entre">
            <h2 className="carte-titre">{t('Attendus maintenant')}</h2>
            {creneauEnCours && <span className="badge badge-attention">{formaterCreneau(creneauEnCours)}</span>}
          </div>
          {attendus.length === 0 ? (
            <p className="aide">{commandes.length === 0 ? t('Aucune réservation pour aujourd’hui.') : t('Tout le monde est servi.')}</p>
          ) : (
            <ul className="comptoir-attendus-liste">
              {attendus.slice(0, ATTENDUS_AFFICHES).map((commande) => (
                <li key={commande.reservation_id}>
                  <div>
                    <strong>{commande.nom}</strong>
                    <span className="mention">{commande.plat}{commande.creneau ? ` · ${formaterCreneau(commande.creneau)}` : ''}</span>
                  </div>
                  <span className="comptoir-attendus-code">{commande.code_retrait}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="comptoir-attendus-bilan">
            <strong>{servis}</strong> {t('remis')} · <strong>{commandes.length - servis}</strong> {t('restants')}
          </p>
        </aside>
      </div>
    </section>
  )
}
