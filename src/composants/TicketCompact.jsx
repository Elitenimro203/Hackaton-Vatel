// Ticket de Mes repas façon app de commande : l'heure de passage en très gros, le suivi en 4 étapes, puis le QR et le code côte à côte ; toucher ouvre le code en plein écran.
import { etapeDuRepas } from '../lib/reservations'
import { dateDuJour, formaterCodeRetrait, formaterCreneau, formaterDateCourte, HORAIRE_SERVICE } from '../lib/formatage'
import QrTicket from './QrTicket'
import SuiviRepas from './SuiviRepas'
import Icone from './Icone'

export default function TicketCompact({ reservation, onMontrer }) {
  const { menus: menu } = reservation
  const quand = menu.jour === dateDuJour() ? 'Aujourd’hui' : formaterDateCourte(menu.jour)

  return (
    <article className="ticket-compact" aria-label={`Ticket de retrait ${formaterCodeRetrait(reservation.code_retrait)}`}>
      <span className="carte-statut-surtitre">{quand} · {menu.plat}</span>
      <strong className="ticket-compact-heure">
        {reservation.creneau ? `Passage à ${formaterCreneau(reservation.creneau)}` : `Service ${HORAIRE_SERVICE}`}
      </strong>
      <SuiviRepas etape={etapeDuRepas(reservation)} />
      <button type="button" className="ticket-compact-code" onClick={() => onMontrer(reservation)}>
        {reservation.jeton_retrait && <QrTicket jeton={reservation.jeton_retrait} />}
        <span className="ticket-compact-texte">
          <span className="ticket-libelle">Code de retrait</span>
          <strong className="ticket-compact-numero">{formaterCodeRetrait(reservation.code_retrait)}</strong>
          <span className="ticket-compact-action"><Icone nom="qr" />Montrer au comptoir</span>
        </span>
      </button>
    </article>
  )
}
