// Suivi d'un repas réservé en 4 étapes (Réservé, En cuisine, Prêt, Retiré), comme le suivi d'une commande.
import { ETAPES_REPAS } from '../lib/reservations'
import Icone from './Icone'

export default function SuiviRepas({ etape }) {
  return (
    <ol className="suivi-repas" aria-label={`Étape : ${ETAPES_REPAS[etape]}`}>
      {ETAPES_REPAS.map((libelle, position) => {
        const classe = position < etape ? 'suivi-etape faite' : position === etape ? 'suivi-etape actif' : 'suivi-etape'
        return (
          <li key={libelle} className={classe} aria-current={position === etape ? 'step' : undefined}>
            <span className="suivi-point">{position < etape && <Icone nom="coche" />}</span>
            <span className="suivi-libelle">{libelle}</span>
          </li>
        )
      })}
    </ol>
  )
}
