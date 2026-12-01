// Onglet Menu de l'élève : la semaine jour par jour, les plats au choix de chaque jour (ceux qui lui vont en premier) et l'ouverture de la fiche pour réserver.
import { useCallback, useEffect, useState } from 'react'
import { chargerMenusEntre, decrireFormule, platsDuJour } from '../lib/menus'
import { chargerMesReservationsEntre, reservationFermee } from '../lib/reservations'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import { problemeDuPlat } from '../lib/allergenes'
import {
  dateDuJour,
  formaterDate,
  formaterJourCourt,
  formaterNumeroJour,
  joursOuvresDeLaSemaine,
} from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import ChoixPlat from '../composants/ChoixPlat'
import Icone from '../composants/Icone'
import '../menus.css'
import NavigationSemaine from '../composants/NavigationSemaine'
import Vide from '../composants/Vide'
import { t } from '../lib/langue'
import { RESTAURANT_PERSONNEL } from '../lib/etablissement'

// Pastille sous le jour : vert si au moins un plat lui va, rouge si aucun
function classeDuJour(plats, estActif, profil, fermee) {
  const classes = ['jour']
  // Jour passé ou réservations closes (la veille à 18 h) : la case est grisée
  if (fermee) classes.push('jour-ferme')
  if (plats.length > 0) classes.push(plats.some((menu) => !problemeDuPlat(menu, profil)) ? 'jour-ok' : 'jour-risque')
  if (estActif) classes.push('actif')
  return classes.join(' ')
}

// Jour affiché au départ : aujourd'hui en semaine, sinon le lundi qui vient
function jourDeDepart(aujourdhui) {
  const jours = joursOuvresDeLaSemaine(aujourdhui)
  return jours.includes(aujourdhui) ? aujourdhui : jours[0]
}

// Le plat réservé d'abord, puis ceux qui vont au profil, puis les autres
function trierPourLeProfil(plats, profil, idReserve) {
  const rang = (menu) => (menu.id === idReserve ? 0 : problemeDuPlat(menu, profil) ? 2 : 1)
  return [...plats].sort((a, b) => rang(a) - rang(b))
}

function etatDuPlat(menu, idReserve, fermee) {
  if (menu.id === idReserve) return 'reserve'
  if (idReserve) return 'autre'
  return fermee ? 'ferme' : 'libre'
}

export default function MenuSemaine({ profil, onOuvrirPlat, onVoirReservations }) {
  const aujourdhui = dateDuJour()
  const [jourChoisi, setJourChoisi] = useState(() => jourDeDepart(aujourdhui))
  const [erreur, setErreur] = useState(null)
  const joursSemaine = joursOuvresDeLaSemaine(jourChoisi)
  const lundi = joursSemaine[0]
  const vendredi = joursSemaine[4]
  const cleMemoire = `semaine:${profil.id}:${lundi}`
  const [menus, setMenus] = useState(() => lireMemoire(cleMemoire)?.menus ?? [])
  const [reservations, setReservations] = useState(() => lireMemoire(cleMemoire)?.reservations ?? [])
  const [chargement, setChargement] = useState(() => !lireMemoire(cleMemoire))

  const charger = useCallback(async () => {
    const [resultatMenus, resultatReservations] = await Promise.all([
      chargerMenusEntre(lundi, vendredi),
      chargerMesReservationsEntre(profil.id, lundi, vendredi),
    ])
    if (!resultatMenus.erreur && !resultatReservations.erreur) {
      ecrireMemoire(cleMemoire, { menus: resultatMenus.menus, reservations: resultatReservations.reservations })
    }
    setMenus(resultatMenus.menus)
    setReservations(resultatReservations.reservations)
    setErreur(resultatMenus.erreur || resultatReservations.erreur)
    setChargement(false)
  }, [lundi, vendredi, profil.id, cleMemoire])

  useEffect(() => {
    charger()
  }, [charger])

  useTempsReel('menus', charger)
  useTempsReel('reservations', charger, `eleve_id=eq.${profil.id}`)

  const plats = platsDuJour(menus, jourChoisi)
  const idReserve = reservations.find((resa) => plats.some((menu) => menu.id === resa.menu_id))?.menu_id ?? null
  const fermee = reservationFermee(jourChoisi)
  const formule = decrireFormule(plats[0])

  function changerSemaine(nouveauLundi) {
    const enMemoire = lireMemoire(`semaine:${profil.id}:${nouveauLundi}`)
    if (enMemoire) {
      setMenus(enMemoire.menus)
      setReservations(enMemoire.reservations)
    } else {
      setChargement(true)
    }
    setJourChoisi(nouveauLundi)
  }

  function ouvrir(menu) {
    if (menu.id === idReserve) onVoirReservations()
    else onOuvrirPlat(menu)
  }

  function phraseDuJour() {
    if (idReserve) return t('Ton repas est réservé. Annule-le dans Mes repas pour changer de plat.')
    if (fermee) return t('Réservations fermées pour ce jour (la veille à 18 h).')
    return t('{nombre} plats au choix. Réserve la veille à 18 h au plus tard.', { nombre: plats.length })
  }

  return (
    <section className="pile">
      <h1>{t('À chaque jour, son bonheur.')}</h1>
      <NavigationSemaine lundi={lundi} onChanger={changerSemaine} classeTitre="texte-safran" />

      <div className="jours" role="group" aria-label={t('Jours de la semaine')}>
        {joursSemaine.map((jour) => (
          <button
            key={jour}
            type="button"
            className={classeDuJour(platsDuJour(menus, jour), jour === jourChoisi, profil, reservationFermee(jour))}
            aria-pressed={jour === jourChoisi}
            aria-label={formaterDate(jour)}
            onClick={() => setJourChoisi(jour)}
          >
            <span className="jour-nom">{formaterJourCourt(jour)}</span>
            <span className="jour-numero">{formaterNumeroJour(jour)}</span>
          </button>
        ))}
      </div>

      {chargement && (
        <div className="chargement" aria-label={t('Chargement du menu…')}>
          <div className="squelette squelette-ligne" />
          <div className="squelette" />
          <div className="squelette" />
        </div>
      )}

      {!chargement && erreur && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Impossible de charger le menu')}</strong>
            <p>{erreur}</p>
          </div>
        </div>
      )}

      {!chargement && !erreur && plats.length === 0 && (
        <Vide
          icone="calendrier"
          titre={t('Pas encore de menu ce jour-là')}
          texte={t(RESTAURANT_PERSONNEL ? 'Le restaurant prépare la suite. Regarde un autre jour.' : 'La cantine prépare la suite. Regarde un autre jour.')}
          libelleBouton={jourChoisi === lundi ? undefined : t('Voir lundi')}
          onAction={() => setJourChoisi(lundi)}
        />
      )}

      {!chargement && !erreur && plats.length > 0 && (
        <>
          <div className="formule-jour">
            <span className="surtitre">{formaterDate(jourChoisi)}</span>
            {formule && <p className="formule-jour-texte">Entrée, dessert et boisson : {formule}</p>}
            <p className="aide">{phraseDuJour()}</p>
          </div>

          <div className="liste-choix cascade">
            {trierPourLeProfil(plats, profil, idReserve).map((menu) => (
              <ChoixPlat key={menu.id} menu={menu} profil={profil} etat={etatDuPlat(menu, idReserve, fermee)} onOuvrir={ouvrir} />
            ))}
          </div>

          {idReserve && (
            <button type="button" className="btn" onClick={onVoirReservations}>
              {t('Voir mon ticket')}
            </button>
          )}
        </>
      )}
    </section>
  )
}
