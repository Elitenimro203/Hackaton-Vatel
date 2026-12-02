// Onglet « À table » de l'élève, façon app de commande : carte de statut (repas réservé ou temps restant), suggestion « Pour toi », puces des jours ouverts, plats du jour choisi.
import { useCallback, useEffect, useState } from 'react'
import { chargerMenusEntre, listerAccompagnements, platsDuJour, prixPourProfil } from '../lib/menus'
import { chargerMesReservationsEntre, reservationFermee } from '../lib/reservations'
import { chargerChoixDuJour } from '../lib/choixDuJour'
import { chargerNotesDesPlats, choisirSuggestion } from '../lib/suggestions'
import { problemeDuPlat } from '../lib/allergenes'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import { ajouterJours, dateDuJour, formaterDate, formaterJourCourt, formaterMontant, formaterNumeroJour, prenomAffiche } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import { MINUTES_RAPPEL_URGENT, jourRate, minutesAvantLimite } from '../lib/rappels'
import RappelReservation from '../composants/RappelReservation'
import LigneDroitRepas from '../composants/LigneDroitRepas'
import CarteStatut from '../composants/CarteStatut'
import SuggestionPourToi from '../composants/SuggestionPourToi'
import CartePlat from '../composants/CartePlat'
import Vide from '../composants/Vide'
import Icone from '../composants/Icone'
import { t } from '../lib/langue'
import { RESTAURANT_PERSONNEL, THEME } from '../lib/etablissement'

// Ton plus posé au restaurant du personnel d'un hôtel
const SALUT = RESTAURANT_PERSONNEL ? 'Bonjour {prenom}. Que mange-t-on ?' : 'Eh, {prenom}. On mange quoi ?'

// Maison et Palace : une carte de restaurant (date, titre, accompagnements, prix dit une fois) au lieu de la salutation
const CARTE_EDITORIALE = THEME !== 'appetit'

const JOURS_AFFICHES = 13
const JOURS_EN_PUCES = 5
const UNE_MINUTE = 60 * 1000

export default function ATable({ profil, onOuvrirPlat, onVoirMenu, onVoirReservations }) {
  const aujourdhui = dateDuJour()
  const cleMemoire = `a-table:${profil.id}`
  const [menus, setMenus] = useState(() => lireMemoire(cleMemoire)?.menus ?? [])
  const [reservations, setReservations] = useState(() => lireMemoire(cleMemoire)?.reservations ?? [])
  const [chargement, setChargement] = useState(() => !lireMemoire(cleMemoire))
  const [erreur, setErreur] = useState(null)
  const [maintenant, setMaintenant] = useState(() => new Date())
  const [jourChoisi, setJourChoisi] = useState(null)
  const [choix, setChoix] = useState({})
  const [notes, setNotes] = useState({})
  const prenom = prenomAffiche(profil.nom, 'toi')

  const charger = useCallback(async () => {
    const fin = ajouterJours(aujourdhui, JOURS_AFFICHES)
    const [resultatMenus, resultatReservations] = await Promise.all([
      chargerMenusEntre(aujourdhui, fin),
      chargerMesReservationsEntre(profil.id, aujourdhui, fin),
    ])
    if (!resultatMenus.erreur && !resultatReservations.erreur) {
      ecrireMemoire(cleMemoire, { menus: resultatMenus.menus, reservations: resultatReservations.reservations })
    }
    setMenus(resultatMenus.menus)
    setReservations(resultatReservations.reservations)
    setErreur(resultatMenus.erreur || resultatReservations.erreur)
    setChargement(false)
  }, [aujourdhui, profil.id, cleMemoire])

  useEffect(() => {
    charger()
  }, [charger])

  // Les notes des plats changent peu : chargées une fois, pour la suggestion « Pour toi »
  useEffect(() => {
    let actif = true
    chargerNotesDesPlats().then((resultat) => actif && setNotes(resultat))
    return () => {
      actif = false
    }
  }, [])

  // Le compte à rebours avant 18 h se met à jour chaque minute
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(new Date()), UNE_MINUTE)
    return () => clearInterval(minuteur)
  }, [])

  useTempsReel('menus', charger)
  useTempsReel('reservations', charger, `eleve_id=eq.${profil.id}`)

  // Les jours encore ouverts à la réservation (jusqu'à la veille 18 h)
  const menusOuverts = menus.filter((menu) => !reservationFermee(menu.jour))
  const joursOuverts = [...new Set(menusOuverts.map((menu) => menu.jour))].slice(0, JOURS_EN_PUCES)
  const prochainJour = joursOuverts[0]
  const jourAffiche = joursOuverts.includes(jourChoisi) ? jourChoisi : prochainJour
  // Le plat déjà réservé ce jour-là passe en tête, puis ceux qui vont au profil, puis ceux qui posent problème
  const idReserveDuJour = jourAffiche ? reservations.find((reservation) => menus.find((menu) => menu.id === reservation.menu_id)?.jour === jourAffiche)?.menu_id : null
  const platsAffiches = (jourAffiche ? platsDuJour(menusOuverts, jourAffiche) : [])
    .map((menu, position) => ({ menu, rang: (menu.id === idReserveDuJour ? -100 : 0) + (problemeDuPlat(menu, profil) ? 10 : 0) + position }))
    .sort((a, b) => a.rang - b.rang)
    .map(({ menu }) => menu)

  // Combien d'élèves ont choisi chaque plat du jour affiché (rien si le patch SQL manque)
  useEffect(() => {
    if (!jourAffiche) return
    let actif = true
    chargerChoixDuJour(jourAffiche).then((nombres) => actif && setChoix(nombres))
    return () => {
      actif = false
    }
  }, [jourAffiche, reservations])

  const menuDe = (reservation) => menus.find((menu) => menu.id === reservation.menu_id)
  const reservationDuJour = (jour) => reservations.find((reservation) => menuDe(reservation)?.jour === jour)
  const idReserveAffiche = jourAffiche ? reservationDuJour(jourAffiche)?.menu_id ?? null : null

  // Le repas réservé le plus proche (aujourd'hui d'abord), pour la carte de statut
  const reservationProche = [...reservations]
    .filter((reservation) => menuDe(reservation))
    .sort((a, b) => menuDe(a).jour.localeCompare(menuDe(b).jour))[0]
  const repasProche = reservationProche ? { reservation: reservationProche, menu: menuDe(reservationProche) } : null

  const minutesRestantes = prochainJour ? minutesAvantLimite(prochainJour, maintenant) : null
  const prochainReserve = prochainJour ? Boolean(reservationDuJour(prochainJour)) : false
  const urgent = Boolean(prochainJour) && !prochainReserve && minutesRestantes <= MINUTES_RAPPEL_URGENT
  const jourManque = jourRate(menus, reservations, aujourdhui, maintenant)
  const joursReserves = new Set(reservations.map((reservation) => menuDe(reservation)?.jour).filter(Boolean))
  const suggestion = choisirSuggestion(menusOuverts, joursReserves, notes, profil)

  const prixDuJour = [...new Set(platsAffiches.map((menu) => prixPourProfil(menu, profil)))]
  const prixUnique = prixDuJour.length === 1 ? prixDuJour[0] : null
  const accompagnements = listerAccompagnements(platsAffiches[0])

  function etatDuPlat(menu) {
    if (menu.id === idReserveAffiche) return 'reserve'
    return idReserveAffiche ? 'autre' : 'libre'
  }

  function ouvrir(menu, evenement) {
    if (menu.id === idReserveAffiche) {
      onVoirReservations()
      return
    }
    onOuvrirPlat(menu, evenement?.currentTarget?.querySelector('img'))
  }

  if (chargement) {
    return (
      <section className="pile a-table">
        <p className="a-table-bonjour">{t(SALUT, { prenom })}</p>
        <div className="chargement" aria-label={t('Chargement des plats…')}>
          <div className="squelette squelette-statut" />
          <div className="carrousel-plats">
            <div className="squelette squelette-carte-plat" />
            <div className="squelette squelette-carte-plat" />
          </div>
        </div>
      </section>
    )
  }

  if (erreur) {
    return (
      <section className="pile a-table">
        <h1>{t(SALUT, { prenom })}</h1>
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Impossible de charger les plats')}</strong>
            <p>{erreur}</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="pile a-table">
      {CARTE_EDITORIALE && jourAffiche ? (
        <header className="a-table-titre">
          <span className="surtitre">{formaterDate(jourAffiche)} · {t('Déjeuner')}</span>
          <h1>{t('La carte du jour')}</h1>
          {(accompagnements || prixUnique !== null) && (
            <p className="aide">
              {accompagnements && t('Avec chaque assiette : {liste}', { liste: accompagnements })}
              {accompagnements && prixUnique !== null && ' · '}
              {prixUnique !== null && <span className="a-table-prix">{prixUnique === 0 ? t('Offert') : formaterMontant(prixUnique)}</span>}
            </p>
          )}
        </header>
      ) : (
        <p className="a-table-bonjour">{t(SALUT, { prenom })}</p>
      )}

      {/* Sur grand écran, cette colonne reste collée à droite des plats */}
      <div className="a-table-cote">
        <CarteStatut
          repas={repasProche && (!prochainJour || prochainReserve || repasProche.menu.jour === aujourdhui) ? repasProche : null}
          prochainJour={prochainJour}
          minutesRestantes={minutesRestantes}
          urgent={urgent}
          onVoirRepas={onVoirReservations}
        />
        <SuggestionPourToi suggestion={suggestion} onOuvrir={ouvrir} />
      </div>

      <RappelReservation jourManque={jourManque} onVoirMenu={onVoirMenu} />
      <LigneDroitRepas droit={profil.droit} />

      {!jourAffiche && (
        <Vide
          icone="a-table"
          titre={t('La cuisine prépare la suite')}
          texte={t('Aucun plat n\'est encore ouvert à la réservation. Jette un œil au menu de la semaine.')}
          libelleBouton={t('Voir la semaine')}
          onAction={onVoirMenu}
        />
      )}

      {jourAffiche && (
        <>
          <div className="puces-jours" role="tablist" aria-label={t('Jour du repas')}>
            {joursOuverts.map((jour) => (
              <button
                key={jour}
                type="button"
                role="tab"
                aria-selected={jour === jourAffiche}
                className={jour === jourAffiche ? 'puce-jour actif' : 'puce-jour'}
                onClick={() => setJourChoisi(jour)}
              >
                <span className="puce-jour-nom">{formaterJourCourt(jour)}</span>
                <span className="puce-jour-numero">{formaterNumeroJour(jour)}</span>
                {reservationDuJour(jour) && <span className="puce-jour-point" aria-label={t('réservé')} />}
              </button>
            ))}
          </div>

          <div className="titre-section">
            <h2>{t('{nombre} plats au choix', { nombre: platsAffiches.length })}</h2>
            <span className="mention">{idReserveAffiche ? t('Ton repas est réservé') : t('Touche un plat')}</span>
          </div>

          <div className={prixUnique ? 'carrousel-plats cascade prix-unique' : 'carrousel-plats cascade'} key={jourAffiche}>
            {platsAffiches.map((menu) => (
              <CartePlat
                key={menu.id}
                menu={menu}
                profil={profil}
                etat={etatDuPlat(menu)}
                nombreChoix={choix[menu.id]}
                onOuvrir={ouvrir}
              />
            ))}
          </div>
        </>
      )}

      <button type="button" className="btn btn-discret" onClick={onVoirMenu}>
        <span className="avec-icone">{t('Voir toute la semaine')}<Icone nom="fleche-droite" /></span>
      </button>
    </section>
  )
}
