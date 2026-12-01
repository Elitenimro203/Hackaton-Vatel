// Retour de la page de paiement Mobile Money : suit le paiement jusqu'à la confirmation de l'opérateur (réussi, refusé ou encore en attente).
import { useEffect, useState } from 'react'
import { verifierPaiement } from '../lib/paiements'
import { formaterMontant } from '../lib/formatage'
import Icone from './Icone'
import { t } from '../lib/langue'

const INTERVALLE_VERIFICATION = 4000
const NOMBRE_MAX_VERIFICATIONS = 30

export default function SuiviPaiement({ transactionId, pourParent, afficherToast, onFermer }) {
  const [etat, setEtat] = useState({ statut: 'en_attente', montant: null, abandon: false })

  useEffect(() => {
    let annule = false
    let essais = 0
    let minuterie = null

    async function verifier() {
      essais += 1
      const resultat = await verifierPaiement(transactionId)
      if (annule) return
      if (resultat.erreur) {
        setEtat({ statut: 'erreur', montant: null, abandon: true, message: resultat.erreur })
        return
      }
      if (resultat.statut === 'reussi') afficherToast(t('{montant} ajoutés au solde.', { montant: formaterMontant(resultat.montant) }))
      if (resultat.statut === 'en_attente' && essais < NOMBRE_MAX_VERIFICATIONS) {
        setEtat({ statut: 'en_attente', montant: resultat.montant, abandon: false })
        minuterie = setTimeout(verifier, INTERVALLE_VERIFICATION)
        return
      }
      setEtat({ statut: resultat.statut, montant: resultat.montant, abandon: resultat.statut === 'en_attente' })
    }

    verifier()
    return () => {
      annule = true
      clearTimeout(minuterie)
    }
  }, [transactionId, afficherToast])

  const montant = etat.montant ? formaterMontant(etat.montant) : t('Le montant')

  return (
    <section className="pile-serree">
      {etat.statut === 'en_attente' && !etat.abandon && (
        <div className="verif" role="status">
          <span className="anneau" aria-hidden="true" />
          <div>
            <p className="verif-titre">{t('Paiement en cours de confirmation…')}</p>
            <p className="verif-texte">{t(pourParent ? 'Validez le paiement sur le téléphone si l’opérateur le demande.' : 'Valide le paiement sur le téléphone si l’opérateur le demande.')}</p>
          </div>
        </div>
      )}

      {etat.statut === 'en_attente' && etat.abandon && (
        <div className="verif" role="status">
          <Icone nom="chronometre" className="verif-icone" />
          <div>
            <p className="verif-titre">{t('Paiement toujours en attente')}</p>
            <p className="verif-texte">{t('{montant} sera ajouté au solde dès que l’opérateur confirmera. Rien à refaire.', { montant })}</p>
          </div>
        </div>
      )}

      {etat.statut === 'reussi' && (
        <div className="verif verif-ok" role="status">
          <Icone nom="coche-ronde" className="verif-icone" />
          <div>
            <p className="verif-titre">{t('Recharge reçue')}</p>
            <p className="verif-texte">{t('{montant} ajoutés au solde.', { montant })}</p>
          </div>
        </div>
      )}

      {(etat.statut === 'echoue' || etat.statut === 'erreur') && (
        <div className="verif verif-danger" role="alert">
          <Icone nom="alerte" className="verif-icone" />
          <div>
            <p className="verif-titre">{t('Paiement non abouti')}</p>
            <p className="verif-texte">{etat.message || t(pourParent ? 'Aucun montant n’a été débité. Vous pouvez réessayer depuis Recharger.' : 'Aucun montant n’a été débité. Tu peux réessayer depuis Recharger.')}</p>
          </div>
        </div>
      )}

      {(etat.statut !== 'en_attente' || etat.abandon) && (
        <button type="button" className="btn btn-secondaire" onClick={onFermer}>
          {t('Fermer')}
        </button>
      )}
    </section>
  )
}
