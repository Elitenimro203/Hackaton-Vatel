// Ticket crème à bords dentelés : le plat, le QR (jeton de retrait) à montrer au comptoir, le jour, l'heure de passage (ou du service) et le code de secours « CJ · 0812 ».
import QrTicket from './QrTicket'
import { formaterCodeRetrait, formaterCreneau, formaterDateCourte, HORAIRE_SERVICE } from '../lib/formatage'
import { t } from '../lib/langue'

export default function TicketRetrait({ plat, jour, code, jeton, creneau = null }) {
  return (
    <article className="ticket ticket-gauche" aria-label={t('Ticket de retrait {code}', { code: formaterCodeRetrait(code) })}>
      <span className="ticket-libelle">{t('Ton petit bonheur de midi')}</span>
      <h2 className="ticket-plat">{plat}</h2>
      <div className="ticket-separation" />
      {jeton && <QrTicket jeton={jeton} />}
      <p className="ticket-secours">{t('Pas de réseau ou écran cassé ? Donne ton code au comptoir.')}</p>
      <div className="ticket-separation" />
      <div className="ticket-colonnes">
        <div>
          <span className="ticket-libelle">{formaterDateCourte(jour)}</span>
          <strong className="ticket-valeur">{creneau ? t('Passe à {heure}', { heure: formaterCreneau(creneau) }) : HORAIRE_SERVICE}</strong>
        </div>
        <div className="ticket-droite">
          <span className="ticket-libelle">{t('Retrait')}</span>
          <strong className="ticket-valeur">{formaterCodeRetrait(code)}</strong>
        </div>
      </div>
    </article>
  )
}
