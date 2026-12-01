// Rappel d'une ligne en haut de « À table » : il reste peu de temps pour réserver, ou un jour est raté (réservations fermées la veille à 18 h).
import { formaterDateCourte } from '../lib/formatage'
import { formaterTempsRestant } from '../lib/rappels'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function RappelReservation({ jourUrgent, minutesRestantes, jourManque, onVoirMenu }) {
  if (jourUrgent) {
    return (
      <p className="rappel-ligne rappel-ligne-urgent" role="status">
        <Icone nom="horloge" />
        <span>{t('Plus que')} <strong>{formaterTempsRestant(minutesRestantes)}</strong> {t('pour réserver {jour}', { jour: formaterDateCourte(jourUrgent) })}</span>
      </p>
    )
  }

  if (jourManque) {
    return (
      <button type="button" className="rappel-ligne" onClick={onVoirMenu}>
        <Icone nom="calendrier-barre" />
        <span>{t('Rien de réservé {jour}.', { jour: formaterDateCourte(jourManque) })} <strong>{t('Réserve ta semaine')}</strong></span>
        <Icone nom="fleche-droite" />
      </button>
    )
  }

  return null
}
