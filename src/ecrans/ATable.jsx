// Onglet « À table » de l'élève : rappel de l'heure limite (ou du jour raté), le prochain repas à réserver, un plat vedette en grand et les autres plats au choix du même jour.
import { useCallback, useEffect, useState } from 'react'
import { chargerMenusEntre, decrireFormule, platsDuJour, prixPourProfil } from '../lib/menus'
import { chargerMesReservationsEntre, reservationFermee } from '../lib/reservations'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import { problemeDuPlat } from '../lib/allergenes'
import { ajouterJours, dateDuJour, formaterDateCourte, formaterMontant, prenomAffiche } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import { MINUTES_RAPPEL_URGENT, jourRate, minutesAvantLimite } from '../lib/rappels'
import RappelReservation from '../composants/RappelReservation'
import ChoixPlat from '../composants/ChoixPlat'
import Vide from '../composants/Vide'
import Icone from '../composants/Icone'

const JOURS_AFFICHES = 13
const UNE_MINUTE = 60 * 1000

export default function ATable({ profil, onOuvrirPlat, onVoirMenu, onVoirReservations }) {
  const aujourdhui = dateDuJour()
  const cleMemoire = `a-table:${profil.id}`
  const [menus, setMenus] = useState(() => lireMemoire(cleMemoire)?.menus ?? [])
  const [reservations, setReservations] = useState(() => lireMemoire(cleMemoire)?.reservations ?? [])
  const [chargement, setChargement] = useState(() => !lireMemoire(cleMemoire))
  const [erreur, setErreur] = useState(null)
  const [maintenant, setMaintenant] = useState(() => new Date())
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

  // Le compte à rebours avant 18 h se met à jour chaque minute
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(new Date()), UNE_MINUTE)
    return () => clearInterval(minuteur)
  }, [])

  useTempsReel('menus', charger)
  useTempsReel('reservations', charger, `eleve_id=eq.${profil.id}`)

  // Le premier jour encore ouvert à la réservation (jusqu'à la veille 18 h) et ses plats au choix
  const menusOuverts = menus.filter((menu) => !reservationFermee(menu.jour))
  const prochainJour = menusOuverts[0]?.jour
  const platsDuProchainJour = prochainJour ? platsDuJour(menusOuverts, prochainJour) : []
  const idReserve = reservations.find((resa) => platsDuProchainJour.some((menu) => menu.id === resa.menu_id))?.menu_id ?? null
  // La vedette : le plat réservé, sinon le premier qui va au profil (avec photo de préférence), sinon le premier du jour
  const vedette =
    platsDuProchainJour.find((menu) => menu.id === idReserve) ||
    platsDuProchainJour.find((menu) => !problemeDuPlat(menu, profil) && menu.photo_url) ||
    platsDuProchainJour.find((menu) => !problemeDuPlat(menu, profil)) ||
    platsDuProchainJour[0]
  const autresChoix = platsDuProchainJour.filter((menu) => menu !== vedette)
  const estReserve = (menu) => menu.id === idReserve

  const minutesRestantes = prochainJour ? minutesAvantLimite(prochainJour, maintenant) : null
  const jourUrgent = prochainJour && !idReserve && minutesRestantes <= MINUTES_RAPPEL_URGENT ? prochainJour : null
  const jourManque = jourRate(menus, reservations, aujourdhui, maintenant)

  function ouvrir(menu) {
    if (estReserve(menu)) onVoirReservations()
    else onOuvrirPlat(menu)
  }

  if (chargement) {
    return (
      <section className="pile">
        <p className="a-table-salut">
          Eh, {prenom}.<span>On mange quoi ?</span>
        </p>
        <div className="chargement" aria-label="Chargement du plat du jour…">
          <div className="squelette squelette-photo" />
          <div className="squelette squelette-ligne" />
          <div className="squelette" />
        </div>
      </section>
    )
  }

  if (erreur) {
    return (
      <section className="pile">
        <h1>Eh, {prenom}. On mange quoi ?</h1>
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>Impossible de charger les plats</strong>
            <p>{erreur}</p>
          </div>
        </div>
      </section>
    )
  }

  if (!vedette) {
    return (
      <section className="pile">
        <h1>Eh, {prenom}. On mange quoi ?</h1>
        <RappelReservation jourManque={jourManque} onVoirMenu={onVoirMenu} />
        <Vide
          icone="a-table"
          titre="La cuisine prépare la suite"
          texte="Aucun plat n'est encore ouvert à la réservation. Jette un œil au menu de la semaine."
          libelleBouton="Voir la semaine"
          onAction={onVoirMenu}
        />
      </section>
    )
  }

  const problemeVedette = problemeDuPlat(vedette, profil)
  const vedetteReservee = estReserve(vedette)

  return (
    <section className="pile a-table">
      <p className="a-table-salut">
        Eh, {prenom}.<span>On mange quoi ?</span>
      </p>

      <RappelReservation
        jourUrgent={jourUrgent}
        minutesRestantes={minutesRestantes}
        jourManque={jourManque}
        onVoirMenu={onVoirMenu}
      />

      <article className="plat-vedette">
        {vedette.photo_url && <img className="plat-vedette-photo" src={vedette.photo_url} alt={vedette.plat} fetchPriority="high" decoding="async" />}
        <div className="plat-vedette-contenu">
          <div className="rangee">
            <span className="pastille">{vedette.jour === aujourdhui ? 'Le feu du jour' : formaterDateCourte(vedette.jour)}</span>
            {vedetteReservee && <span className="pastille pastille-ok"><Icone nom="coche" />Réservé</span>}
            {!vedetteReservee && problemeVedette && (
              <span className="pastille pastille-danger"><Icone nom="alerte" />{problemeVedette}</span>
            )}
          </div>
          <h1 className="nom-vedette mots">
            {vedette.plat.split(' ').map((mot, position) => (
              <span key={position}>{mot}&nbsp;</span>
            ))}
          </h1>
          <p className="phrase-gourmande">{decrireFormule(vedette) || 'La braise crépite. Le piment réveille.'}</p>
          <button type="button" className="btn" onClick={() => ouvrir(vedette)}>
            {vedetteReservee ? 'Voir mon ticket' : 'Choisir ce plat'}
            {!vedetteReservee && <span className="btn-prix">{formaterMontant(prixPourProfil(vedette, profil))}</span>}
          </button>
        </div>
      </article>

      {autresChoix.length > 0 && (
        <>
          <div className="titre-section">
            <h2>Ou un autre plat au choix</h2>
          </div>
          <div className="liste-choix cascade">
            {autresChoix.map((menu) => (
              <ChoixPlat key={menu.id} menu={menu} profil={profil} etat={idReserve ? 'autre' : 'libre'} onOuvrir={ouvrir} />
            ))}
          </div>
        </>
      )}

      <button type="button" className="btn btn-discret" onClick={onVoirMenu}>
        <span className="avec-icone">Voir toute la semaine<Icone nom="fleche-droite" /></span>
      </button>
    </section>
  )
}
