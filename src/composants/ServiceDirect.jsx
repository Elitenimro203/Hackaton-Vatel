// Service du jour en Appétit (maquette v2) : à gauche ce qui reste à remettre plat par plat, à droite les prochains passages par créneau.
import { formaterCreneau, formaterNombre } from '../lib/formatage'
import { MOTS } from '../lib/etablissement'
import { t } from '../lib/langue'
import Icone from './Icone'

const PASSAGES_AFFICHES = 6

// Les convives pas encore servis, dans l'ordre de leur créneau de passage
function prochainsPassages(commandes) {
  return commandes
    .filter((commande) => commande.statut !== 'servie')
    .sort((a, b) => (a.creneau || '99').localeCompare(b.creneau || '99') || (a.nom || '').localeCompare(b.nom || ''))
}

export default function ServiceDirect({ plats, commandes, allergies, termine, enDirect, listeOuverte, onVoirListe }) {
  const total = commandes.length
  const servis = commandes.filter((commande) => commande.statut === 'servie').length
  const attendus = prochainsPassages(commandes)
  const creneauEnCours = attendus.find((commande) => commande.creneau)?.creneau
  // Un convive avec une allergie ou un régime : badge « Allergie » sur sa ligne
  const reservationsASurveiller = new Set(allergies.map((ligne) => ligne.reservation_id))

  return (
    <div className="service-direct-grille">
      <section className="carte service-plats" aria-label={t('Avancement par plat')}>
        <div className="service-plats-entete" aria-hidden="true">
          <span>{t('Plat')}</span>
          <span>{t('Avancement')}</span>
          <span>{termine ? t('Pas retirés') : t('Reste')}</span>
        </div>
        <ul className="service-plats-liste">
          {plats.map((plat) => (
            <li key={plat.plat} className="service-plat">
              <span className="service-plat-vignette">
                {plat.photo ? <img src={plat.photo} alt="" loading="lazy" /> : <Icone nom="a-table" />}
              </span>
              <span className="nom-plat">{plat.plat}</span>
              <span className="service-plat-avancement">
                <span className="mention">{t('{servies} remis sur {portions}', { servies: plat.servies, portions: plat.portions })}</span>
                <progress className="jauge" max={plat.portions} value={plat.servies} />
              </span>
              <strong className="service-plat-reste">{plat.portions - plat.servies}</strong>
            </li>
          ))}
        </ul>
        <div className="service-plats-pied">
          <span>
            <strong>{formaterNombre(servis)}</strong> {t('assiettes remises sur {total}', { total: formaterNombre(total) })}
          </span>
          {enDirect && (
            <span className="service-en-direct">
              <span className="point point-feuille" aria-hidden="true" /> {t('En direct')}
            </span>
          )}
        </div>
      </section>

      <aside className="carte service-passages" aria-label={t('Prochains passages')}>
        <div className="espace-entre">
          <h2 className="carte-titre">{termine ? t('Pas venus') : t('Prochains passages')}</h2>
          {creneauEnCours && <span className="mention">{t('créneau {heure}', { heure: formaterCreneau(creneauEnCours) })}</span>}
        </div>
        {attendus.length === 0 ? (
          <p className="aide">{termine ? t('Tout le monde est venu.') : t('Tout le monde est servi.')}</p>
        ) : (
          <ul className="service-passages-liste">
            {attendus.slice(0, PASSAGES_AFFICHES).map((commande) => (
              <li key={commande.reservation_id}>
                <span className="service-passage-heure">{commande.creneau ? formaterCreneau(commande.creneau) : '—'}</span>
                <span className="service-passage-nom">
                  <strong>{commande.nom}</strong>
                  <span className="mention">{commande.plat}</span>
                </span>
                {reservationsASurveiller.has(commande.reservation_id) ? (
                  <span className="badge badge-erreur">{t('Allergie')}</span>
                ) : (
                  <span className="badge badge-neutre">{t('Réservé')}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn-lien service-passages-lien" onClick={onVoirListe} aria-expanded={listeOuverte}>
          {listeOuverte
            ? t('Masquer la liste')
            : t('Toute la liste · {nombre} {convives}', { nombre: total, convives: t(MOTS.convives) })}{' '}
          →
        </button>
      </aside>
    </div>
  )
}
