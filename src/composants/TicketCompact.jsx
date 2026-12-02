// Ticket crème de Mes repas : le jour et l'heure de passage, le plat, le suivi en 4 étapes, puis sous un pointillé le QR et le code ; toucher ouvre le code en plein écran.
import { etapeDuRepas } from '../lib/reservations'
import { dateDuJour, formaterCodeRetrait, formaterCreneau, formaterDateCourte, HORAIRE_SERVICE } from '../lib/formatage'
import QrTicket from './QrTicket'
import SuiviRepas from './SuiviRepas'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function TicketCompact({ reservation, onMontrer }) {
  const { menus: menu } = reservation
  const quand = menu.jour === dateDuJour() ? t('Aujourd’hui') : formaterDateCourte(menu.jour)

  return (
    <article className="ticket-compact" aria-label={t('Ticket de retrait {code}', { code: formaterCodeRetrait(reservation.code_retrait) })}>
      <span className="carte-statut-surtitre">
        {quand} · {reservation.creneau ? t('Passage à {heure}', { heure: formaterCreneau(reservation.creneau) }) : t('Service {horaire}', { horaire: HORAIRE_SERVICE })}
      </span>
      <strong className="ticket-compact-heure">{menu.plat}</strong>
      <SuiviRepas etape={etapeDuRepas(reservation)} />
      <div className="ticket-compact-separation" aria-hidden="true" />
      <button type="button" className="ticket-compact-code" onClick={() => onMontrer(reservation)}>
        {reservation.jeton_retrait && <QrTicket jeton={reservation.jeton_retrait} />}
        <span className="ticket-compact-texte">
          <span className="ticket-libelle">{t('Code de retrait')}</span>
          <strong className="ticket-compact-numero">{formaterCodeRetrait(reservation.code_retrait)}</strong>
          <span className="ticket-compact-action"><Icone nom="qr" />{t('Montrer au comptoir')}</span>
        </span>
      </button>
    </article>
  )
}
