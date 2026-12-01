// Carte « Pour toi cette semaine » d'À table : le plat de la semaine qui va le mieux à l'élève, d'un toucher vers sa fiche.
import { t } from '../lib/langue'
import { formaterDateCourte } from '../lib/formatage'
import Icone from './Icone'

// suggestion : { menu, raison } calculé par choisirSuggestion(), ou null (rien n'est affiché)
export default function SuggestionPourToi({ suggestion, onOuvrir }) {
  if (!suggestion) return null
  const { menu, raison } = suggestion
  return (
    <button type="button" className="carte suggestion-pour-toi" onClick={(evenement) => onOuvrir(menu, evenement)}>
      {menu.photo_url && <img className="suggestion-photo" src={menu.photo_url} alt="" loading="lazy" decoding="async" />}
      <span className="suggestion-corps">
        <span className="surtitre">{t('On te conseille · {jour}', { jour: formaterDateCourte(menu.jour) })}</span>
        <strong className="suggestion-plat">{menu.plat}</strong>
        <span className="suggestion-raison">{raison}</span>
      </span>
      <Icone nom="fleche-droite" />
    </button>
  )
}
