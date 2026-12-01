// Politique de confidentialité (avant ou après connexion). Connecté : bouton discret « Supprimer mon compte » avec confirmation.
import { useState } from 'react'
import { supprimerMesDonnees } from '../lib/authentification'
import { CONTACT_DONNEES, NOM_ETABLISSEMENT } from '../lib/etablissement'
import { useToucheEchap } from '../lib/useToucheEchap'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function FenetreConfidentialite({ profil, afficherToast, onFermer }) {
  const [confirmation, setConfirmation] = useState(false)
  const [suppressionEnCours, setSuppressionEnCours] = useState(false)
  useToucheEchap(onFermer, !suppressionEnCours)
  const peutSupprimer = profil && profil.role !== 'admin'

  async function supprimer() {
    setSuppressionEnCours(true)
    const message = await supprimerMesDonnees()
    if (message) {
      setSuppressionEnCours(false)
      afficherToast(message, 'erreur')
      return
    }
    afficherToast(t('Vos données personnelles ont été effacées.'))
  }

  return (
    <div className="voile" onClick={(e) => e.target === e.currentTarget && !suppressionEnCours && onFermer()}>
      <div className="fenetre-bas politique" role="dialog" aria-modal="true" aria-labelledby="titre-confidentialite">
        <div className="espace-entre">
          <span className="surtitre">{NOM_ETABLISSEMENT}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label={t('Fermer')} disabled={suppressionEnCours}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id="titre-confidentialite">{t('Vos données, en clair')}</h2>

        <h3>{t('Ce que l’appli garde')}</h3>
        <ul className="liste">
          <li>{t('Votre nom, votre e-mail et votre tarif (élève ou employé).')}</li>
          <li>{t('Votre solde, vos recharges et vos repas réservés, servis ou annulés.')}</li>
          <li>{t('Votre profil alimentaire (allergies, régime) : une donnée de santé, utilisée seulement pour vérifier les plats.')}</li>
          <li>{t('Les notes et commentaires que vous laissez sur les repas.')}</li>
        </ul>

        <h3>{t('Qui les voit')}</h3>
        <ul className="liste">
          <li>{t('Vous, et le parent que vous avez lié avec votre code à usage unique.')}</li>
          <li>{t('Le personnel du comptoir : votre nom, votre plat et vos allergies, au moment de vous servir.')}</li>
          <li>{t('L’administration de la cantine : tout, pour gérer les repas, les stocks et la comptabilité.')}</li>
        </ul>

        <h3>{t('Où elles vont')}</h3>
        <ul className="liste">
          <li>{t('La base de données (Supabase) et l’appli (Vercel) sont hébergées par des prestataires qui ne les utilisent pas pour eux.')}</li>
          <li>{t('Un paiement Mobile Money passe par CinetPay, qui reçoit le montant et votre numéro.')}</li>
          <li>{t('Les commentaires sur les repas peuvent être classés par une IA (Claude, d’Anthropic), sans votre nom.')}</li>
          <li>{t('Rien n’est vendu ni utilisé pour de la publicité.')}</li>
        </ul>

        <h3>{t('Combien de temps')}</h3>
        <p className="aide">
          {t('Tant que votre compte existe. Si vous le supprimez, votre nom, votre e-mail, vos allergies et vos commentaires sont effacés. Les montants restent, sans nom, pour la comptabilité de la cantine (obligation légale).')}
        </p>

        <h3>{t('Vos droits')}</h3>
        <p className="aide">
          {t('Vous pouvez consulter, corriger ou supprimer vos données')}
          {CONTACT_DONNEES ? <>{t(', ou poser une question à')} <strong>{CONTACT_DONNEES}</strong></> : t(', en vous adressant à l’administration de la cantine')}.
          {' '}{t('En Côte d’Ivoire, vous pouvez aussi saisir l’ARTCI (loi n° 2013-450 sur les données personnelles).')}
        </p>

        {peutSupprimer && !confirmation && (
          <button type="button" className="btn btn-discret" onClick={() => setConfirmation(true)}>
            {t('Supprimer mon compte')}
          </button>
        )}

        {peutSupprimer && confirmation && (
          <div className="alerte alerte-erreur pile-serree" role="alert">
            <strong>{t('Supprimer définitivement ce compte ?')}</strong>
            <p>{t('Vous ne pourrez plus vous connecter. Il faut d’abord un solde à zéro et aucun repas réservé.')}</p>
            <button type="button" className="btn btn-danger" onClick={supprimer} disabled={suppressionEnCours}>
              {suppressionEnCours ? t('Suppression…') : t('Oui, supprimer mes données')}
            </button>
            <button type="button" className="btn btn-discret" onClick={() => setConfirmation(false)} disabled={suppressionEnCours}>
              {t('Garder mon compte')}
            </button>
          </div>
        )}

        <button type="button" className="btn btn-secondaire" onClick={onFermer} disabled={suppressionEnCours}>
          {t('Fermer')}
        </button>
      </div>
    </div>
  )
}
