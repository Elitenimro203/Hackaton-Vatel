// Histogramme SVG fait main : convives attendus par créneau, ligne pointillée de la capacité, créneaux pleins en piment.
import { formaterCreneau } from '../lib/formatage'
import { t } from '../lib/langue'

const LARGEUR = 760
const HAUTEUR = 300
const MARGE = { haut: 28, bas: 30 }

export default function HistogrammeCreneaux({ creneaux, capacite }) {
  const plafond = Math.max(capacite * 1.25, ...creneaux.map((creneau) => creneau.reservations), 1)
  const hauteurUtile = HAUTEUR - MARGE.haut - MARGE.bas
  const largeurColonne = LARGEUR / creneaux.length
  const largeurBarre = Math.min(48, largeurColonne * 0.5)
  const versY = (valeur) => MARGE.haut + hauteurUtile * (1 - valeur / plafond)
  const yCapacite = versY(capacite)
  const bas = HAUTEUR - MARGE.bas

  return (
    <svg
      className="histogramme-creneaux"
      viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
      role="img"
      aria-label={t('Convives attendus par créneau, capacité {capacite}', { capacite })}
    >
      <line className="histogramme-capacite" x1="0" x2={LARGEUR} y1={yCapacite} y2={yCapacite} />
      <text className="histogramme-capacite-texte" x={LARGEUR} y={yCapacite - 8} textAnchor="end">
        {t('capacité · {capacite}', { capacite })}
      </text>
      {creneaux.map((creneau, position) => {
        const plein = creneau.reservations > capacite
        const x = position * largeurColonne + (largeurColonne - largeurBarre) / 2
        const y = versY(creneau.reservations)
        const centre = position * largeurColonne + largeurColonne / 2
        return (
          <g key={creneau.creneau}>
            <rect
              className={plein ? 'histogramme-barre histogramme-barre-pleine' : 'histogramme-barre'}
              x={x}
              y={y}
              width={largeurBarre}
              height={Math.max(0, bas - y)}
              rx="10"
            />
            <text className={plein ? 'histogramme-valeur histogramme-valeur-pleine' : 'histogramme-valeur'} x={centre} y={y - 8} textAnchor="middle">
              {creneau.reservations}
            </text>
            <text className="histogramme-heure" x={centre} y={HAUTEUR - 8} textAnchor="middle">
              {formaterCreneau(creneau.creneau)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
