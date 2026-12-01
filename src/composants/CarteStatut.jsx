// Carte de statut en haut de « À table », comme le suivi d'une commande : le repas réservé (heure de passage + étapes) ou le temps qu'il reste pour réserver.
import { etapeDuRepas } from '../lib/reservations'
import { formaterCreneau, formaterDateCourte, HORAIRE_SERVICE, dateDuJour } from '../lib/formatage'
import { formaterTempsRestant } from '../lib/rappels'
import SuiviRepas from './SuiviRepas'
import Icone from './Icone'
import { t } from '../lib/langue'

// repas : { reservation, menu } du repas réservé le plus proche, ou null
export default function CarteStatut({ repas, prochainJour, minutesRestantes, urgent, onVoirRepas }) {
  if (repas) {
    const { reservation, menu } = repas
    const etape = etapeDuRepas({ ...reservation, menus: { jour: menu.jour } })
    const quand = menu.jour === dateDuJour() ? t('Aujourd’hui') : formaterDateCourte(menu.jour)
    return (
      <button type="button" className="carte-statut" onClick={onVoirRepas}>
        <span className="carte-statut-haut">
          <span className="carte-statut-surtitre">{quand} · {menu.plat}</span>
          <Icone nom="fleche-droite" />
        </span>
        <strong className="carte-statut-heure">
          {reservation.creneau ? t('Passage à {heure}', { heure: formaterCreneau(reservation.creneau) }) : t('Service {horaire}', { horaire: HORAIRE_SERVICE })}
        </strong>
        <SuiviRepas etape={etape} />
      </button>
    )
  }

  if (!prochainJour || minutesRestantes == null) return null

  return (
    <div className={urgent ? 'carte-statut carte-statut-urgent' : 'carte-statut'} role="status">
      <span className="carte-statut-haut">
        <span className="carte-statut-surtitre">{t('Réservations ouvertes · {jour}', { jour: formaterDateCourte(prochainJour) })}</span>
        <Icone nom="horloge" />
      </span>
      <strong className="carte-statut-heure">{t('Plus que {duree}', { duree: formaterTempsRestant(minutesRestantes) })}</strong>
      <span className="carte-statut-texte">{t('pour choisir ton plat, jusqu’à la veille 18 h')}</span>
    </div>
  )
}
