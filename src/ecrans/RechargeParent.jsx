// Onglet Recharger du parent : choix de l'enfant, paiement Mobile Money simulé, écran de succès et derniers mouvements de l'enfant (repliés).
import { useCallback, useEffect, useState } from 'react'
import { chargerEnfants } from '../lib/enfants'
import { chargerMesMouvements } from '../lib/mouvements'
import { useTempsReel } from '../lib/useTempsReel'
import ListeMouvements from '../composants/ListeMouvements'
import Vide from '../composants/Vide'
import RechargeMobileMoney from './RechargeMobileMoney'
import RechargeConfirmee from './RechargeConfirmee'
import Icone from '../composants/Icone'
import BlocReplie from '../composants/BlocReplie'
import '../recharge.css'
import { t } from '../lib/langue'
import { THEME } from '../lib/etablissement'

export default function RechargeParent({ idEnfantChoisi, afficherToast, onVoirEnfants }) {
  const [enfants, setEnfants] = useState([])
  const [idEnfant, setIdEnfant] = useState(idEnfantChoisi)
  const [mouvements, setMouvements] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState(null)
  const [recharge, setRecharge] = useState(null)

  const enfant = enfants.find((candidat) => candidat.id === idEnfant) || enfants[0]
  const idEnfantActif = enfant ? enfant.id : null

  const chargerLesEnfants = useCallback(async () => {
    const resultat = await chargerEnfants()
    setEnfants(resultat.enfants)
    setErreur(resultat.erreur)
    setChargement(false)
  }, [])

  const chargerLesMouvements = useCallback(async () => {
    if (!idEnfantActif) return
    const resultat = await chargerMesMouvements(idEnfantActif)
    setMouvements(resultat.mouvements)
  }, [idEnfantActif])

  useEffect(() => {
    chargerLesEnfants()
  }, [chargerLesEnfants])

  useEffect(() => {
    chargerLesMouvements()
  }, [chargerLesMouvements])

  useTempsReel('profiles', chargerLesEnfants)
  useTempsReel('mouvements', chargerLesMouvements)

  function terminer() {
    setRecharge(null)
    chargerLesEnfants()
    chargerLesMouvements()
    window.scrollTo(0, 0)
  }

  if (recharge) {
    return <RechargeConfirmee recharge={recharge} pourParent libelleRetour={t('Retour à l’espace parent')} onRetour={terminer} />
  }

  if (chargement) {
    return (
      <section className="pile">
        <h1>{t('Recharger')}</h1>
        <div className="chargement" aria-label={t('Chargement de vos enfants…')}>
          <div className="squelette" />
          <div className="squelette squelette-ligne" />
        </div>
      </section>
    )
  }

  if (erreur) {
    return (
      <section className="pile">
        <h1>{t('Recharger')}</h1>
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Impossible de charger vos enfants')}</strong>
            <p>{erreur}</p>
          </div>
        </div>
      </section>
    )
  }

  if (!enfant) {
    return (
      <section className="pile">
        <h1>{t('Recharger')}</h1>
        <Vide
          icone="carte-bancaire"
          titre={t('Aucun enfant à recharger')}
          texte={t('Liez d’abord le compte CantiJuste de votre enfant pour recharger son solde.')}
          libelleBouton={t('Lier mon enfant')}
          onAction={onVoirEnfants}
        />
      </section>
    )
  }

  const selecteur = enfants.length > 1 && (
    <fieldset className="groupe-choix">
      <legend className="libelle-groupe">{t('Pour quel enfant ?')}</legend>
      <div className="tuiles-3">
        {enfants.map((candidat) => (
          <label key={candidat.id} className="tuile-paiement">
            <input
              type="radio"
              name="enfant"
              value={candidat.id}
              checked={candidat.id === enfant.id}
              onChange={() => setIdEnfant(candidat.id)}
            />
            {(candidat.nom || t('Enfant')).trim().split(' ')[0]}
          </label>
        ))}
      </div>
    </fieldset>
  )

  // Derniers mouvements : sous le formulaire sur téléphone, sous le solde (colonne de gauche) sur PC
  const derniersMouvements = (
    <BlocReplie
      carte
      titre={t('Ses derniers mouvements')}
      resume={mouvements.length === 0 ? t('Aucun pour l’instant') : `${mouvements.length} mouvement${mouvements.length > 1 ? 's' : ''}`}
    >
      {mouvements.length === 0 ? (
        <p className="aide">{t('Les recharges et les repas apparaîtront ici.')}</p>
      ) : (
        <ListeMouvements mouvements={mouvements} />
      )}
    </BlocReplie>
  )

  return (
    <RechargeMobileMoney
      key={enfant.id}
      beneficiaire={enfant}
      pourParent
      titre={THEME === 'appetit' ? t('Sa carte, en deux touchers.') : `Recharger ${(enfant.nom || 'votre enfant').trim().split(' ')[0]}`}
      selecteur={selecteur}
      complement={derniersMouvements}
      afficherToast={afficherToast}
      onPayee={setRecharge}
    />
  )
}
