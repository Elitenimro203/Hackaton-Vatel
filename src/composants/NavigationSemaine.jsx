// Sélecteur de semaine : flèche précédente, « 23 – 27 novembre », flèche suivante.
import { ajouterJours, formaterPlageSemaine } from '../lib/formatage'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function NavigationSemaine({ lundi, onChanger, classeTitre = '' }) {
  return (
    <div className="navigation-semaine">
      <button type="button" className="btn-icone" onClick={() => onChanger(ajouterJours(lundi, -7))} aria-label={t('Semaine précédente')}>
        <Icone nom="retour" />
      </button>
      <span className={`navigation-semaine-titre ${classeTitre}`}>{formaterPlageSemaine(lundi)}</span>
      <button type="button" className="btn-icone" onClick={() => onChanger(ajouterJours(lundi, 7))} aria-label={t('Semaine suivante')}>
        <Icone nom="suivant" />
      </button>
    </div>
  )
}
