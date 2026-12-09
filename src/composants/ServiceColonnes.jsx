// Service du jour en Appétit, comme un écran de cuisine : une colonne par heure de passage, un ticket par convive avec son code.
import { formaterCodeRetrait, formaterCreneau, formaterNombre } from '../lib/formatage'
import { MOTS } from '../lib/etablissement'
import { t } from '../lib/langue'

const TICKETS_PAR_COLONNE = 4
const SANS_HEURE = 'sans-heure'

// Les commandes rangées par créneau (« 11:50 », « 12:00 »…), les réservations sans heure à la fin
function grouperParCreneau(commandes) {
  const parCreneau = new Map()
  commandes.forEach((commande) => {
    const cle = commande.creneau || SANS_HEURE
    if (!parCreneau.has(cle)) parCreneau.set(cle, [])
    parCreneau.get(cle).push(commande)
  })
  return [...parCreneau.entries()]
    .sort(([a], [b]) => (a === SANS_HEURE ? 1 : b === SANS_HEURE ? -1 : a.localeCompare(b)))
    .map(([creneau, liste]) => ({
      creneau,
      // Ceux qui restent à servir d'abord, puis ceux déjà servis
      commandes: [...liste].sort((x, y) => Number(x.statut === 'servie') - Number(y.statut === 'servie') || (x.nom || '').localeCompare(y.nom || '')),
      servis: liste.filter((commande) => commande.statut === 'servie').length,
    }))
}

function BadgeTicket({ servi, allergie }) {
  if (servi) return <span className="badge badge-succes">{t('Servi')}</span>
  if (allergie) return <span className="badge badge-erreur">{t('Allergie')}</span>
  return <span className="badge badge-neutre">{t('Réservé')}</span>
}

export default function ServiceColonnes({ commandes, allergies, termine, enDirect, listeOuverte, onVoirListe }) {
  const total = commandes.length
  const servis = commandes.filter((commande) => commande.statut === 'servie').length
  // Un convive avec une allergie ou un régime : badge « Allergie » sur son ticket
  const reservationsASurveiller = new Set(allergies.map((ligne) => ligne.reservation_id))
  const allergiesAttendues = commandes.filter((commande) => commande.statut !== 'servie' && reservationsASurveiller.has(commande.reservation_id)).length
  const colonnes = grouperParCreneau(commandes)
  // La colonne « en cours » : le premier créneau où quelqu'un attend encore
  const creneauEnCours = termine ? null : colonnes.find((colonne) => colonne.servis < colonne.commandes.length)?.creneau

  return (
    <div className="pile service-colonnes-bloc">
      <div className="service-resume">
        <span>
          <strong className="service-resume-chiffre">{formaterNombre(servis)}</strong> {t('servis sur {total}', { total: formaterNombre(total) })}
        </span>
        <span>
          <strong className="service-resume-chiffre texte-safran">{formaterNombre(total - servis)}</strong> {termine ? t('pas venus') : t('encore attendus')}
        </span>
        {allergiesAttendues > 0 && (
          <span>
            <strong className="service-resume-chiffre texte-alerte">{allergiesAttendues}</strong> {allergiesAttendues > 1 ? t('allergies à surveiller') : t('allergie à surveiller')}
          </span>
        )}
        {enDirect && (
          <span className="service-en-direct">
            <span className="point point-feuille" aria-hidden="true" /> {t('En direct')}
          </span>
        )}
      </div>

      <div className="service-colonnes" role="list" aria-label={t('Passages par heure')}>
        {colonnes.map((colonne) => {
          const enCours = colonne.creneau === creneauEnCours
          const reste = colonne.commandes.length - TICKETS_PAR_COLONNE
          return (
            <section key={colonne.creneau} role="listitem" className={enCours ? 'carte service-colonne service-colonne-en-cours' : 'carte service-colonne'}>
              <header className="service-colonne-entete">
                <h2 className="nom-plat service-colonne-heure">
                  {colonne.creneau === SANS_HEURE ? t('Sans heure') : formaterCreneau(colonne.creneau)}
                </h2>
                {enCours && <span className="badge badge-attention">{t('en cours')}</span>}
                <span className="mention service-colonne-compte">
                  {t('{servis} servis sur {total}', { servis: colonne.servis, total: colonne.commandes.length })}
                </span>
              </header>
              <ul className="service-tickets">
                {colonne.commandes.slice(0, TICKETS_PAR_COLONNE).map((commande) => {
                  const servi = commande.statut === 'servie'
                  return (
                    <li key={commande.reservation_id} className={servi ? 'service-ticket service-ticket-servi' : 'service-ticket'}>
                      <span className="service-ticket-haut">
                        <span className="service-ticket-code">{formaterCodeRetrait(commande.code_retrait)}</span>
                        <BadgeTicket servi={servi} allergie={reservationsASurveiller.has(commande.reservation_id)} />
                      </span>
                      <strong className="service-ticket-nom">{commande.nom}</strong>
                      <span className="nom-plat service-ticket-plat">{commande.plat}</span>
                    </li>
                  )
                })}
              </ul>
              {reste > 0 && (
                <button type="button" className="btn-lien service-colonne-plus" onClick={onVoirListe}>
                  {t('+ {nombre} autres', { nombre: reste })}
                </button>
              )}
            </section>
          )
        })}
      </div>

      <button type="button" className="btn-lien service-passages-lien" onClick={onVoirListe} aria-expanded={listeOuverte}>
        {listeOuverte
          ? t('Masquer la liste')
          : t('Toute la liste · {nombre} {convives}', { nombre: total, convives: t(MOTS.convives) })}{' '}
        →
      </button>
    </div>
  )
}
