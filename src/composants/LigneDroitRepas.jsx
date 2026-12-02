// Ligne en haut de « À table » pour un employé : ce que la règle du repas de l'établissement lui offre (rien si la règle est le prix employé).
import { formaterMontant } from '../lib/formatage'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function LigneDroitRepas({ droit }) {
  if (!droit || droit.regle === 'payant') return null

  if (droit.regle === 'offert') {
    return (
      <p className="rappel-ligne rappel-ligne-droit" role="status">
        <Icone nom="coche-ronde" />
        <span><strong>{t('Tes repas sont offerts.')}</strong> {t('Choisis ton plat, il ne te coûte rien.')}</span>
      </p>
    )
  }

  if (droit.regle === 'participation') {
    return (
      <p className="rappel-ligne" role="status">
        <Icone nom="portefeuille" />
        <span>{t('Ta part :')} <strong>{formaterMontant(droit.part_employe)}</strong> {t('par repas, l’établissement paie le reste.')}</span>
      </p>
    )
  }

  // Plafonné : repas offerts restants ce mois-ci
  if (droit.offerts_restants > 0) {
    return (
      <p className="rappel-ligne rappel-ligne-droit" role="status">
        <Icone nom="coche-ronde" />
        <span>
          <strong>{t('{nombre} repas offerts', { nombre: droit.offerts_restants })}</strong>{' '}
          {t('restants ce mois-ci, sur {total}.', { total: droit.repas_offerts_mois })}
        </span>
      </p>
    )
  }
  return (
    <p className="rappel-ligne" role="status">
      <Icone nom="portefeuille" />
      <span>{t('Tes {total} repas offerts du mois sont pris.', { total: droit.repas_offerts_mois })} <strong>{t('Les suivants se paient sur ton solde.')}</strong></span>
    </p>
  )
}
