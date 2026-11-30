// Politique de confidentialité (avant ou après connexion). Connecté : bouton discret « Supprimer mon compte » avec confirmation.
import { useState } from 'react'
import { supprimerMesDonnees } from '../lib/authentification'
import { CONTACT_DONNEES, NOM_ETABLISSEMENT } from '../lib/etablissement'
import { useToucheEchap } from '../lib/useToucheEchap'
import Icone from './Icone'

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
    afficherToast('Vos données personnelles ont été effacées.')
  }

  return (
    <div className="voile" onClick={(e) => e.target === e.currentTarget && !suppressionEnCours && onFermer()}>
      <div className="fenetre-bas politique" role="dialog" aria-modal="true" aria-labelledby="titre-confidentialite">
        <div className="espace-entre">
          <span className="surtitre">{NOM_ETABLISSEMENT}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label="Fermer" disabled={suppressionEnCours}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id="titre-confidentialite">Vos données, en clair</h2>

        <h3>Ce que l’appli garde</h3>
        <ul className="liste">
          <li>Votre nom, votre e-mail et votre tarif (élève ou employé).</li>
          <li>Votre solde, vos recharges et vos repas réservés, servis ou annulés.</li>
          <li>Votre profil alimentaire (allergies, régime) : une donnée de santé, utilisée seulement pour vérifier les plats.</li>
          <li>Les notes et commentaires que vous laissez sur les repas.</li>
        </ul>

        <h3>Qui les voit</h3>
        <ul className="liste">
          <li>Vous, et le parent que vous avez lié avec votre code à usage unique.</li>
          <li>Le personnel du comptoir : votre nom, votre plat et vos allergies, au moment de vous servir.</li>
          <li>L’administration de la cantine : tout, pour gérer les repas, les stocks et la comptabilité.</li>
        </ul>

        <h3>Où elles vont</h3>
        <ul className="liste">
          <li>La base de données (Supabase) et l’appli (Vercel) sont hébergées par des prestataires qui ne les utilisent pas pour eux.</li>
          <li>Un paiement Mobile Money passe par CinetPay, qui reçoit le montant et votre numéro.</li>
          <li>Les commentaires sur les repas peuvent être classés par une IA (Claude, d’Anthropic), sans votre nom.</li>
          <li>Rien n’est vendu ni utilisé pour de la publicité.</li>
        </ul>

        <h3>Combien de temps</h3>
        <p className="aide">
          Tant que votre compte existe. Si vous le supprimez, votre nom, votre e-mail, vos allergies et vos commentaires sont effacés.
          Les montants restent, sans nom, pour la comptabilité de la cantine (obligation légale).
        </p>

        <h3>Vos droits</h3>
        <p className="aide">
          Vous pouvez consulter, corriger ou supprimer vos données
          {CONTACT_DONNEES ? <>, ou poser une question à <strong>{CONTACT_DONNEES}</strong></> : ', en vous adressant à l’administration de la cantine'}.
          En Côte d’Ivoire, vous pouvez aussi saisir l’ARTCI (loi n° 2013-450 sur les données personnelles).
        </p>

        {peutSupprimer && !confirmation && (
          <button type="button" className="btn btn-discret" onClick={() => setConfirmation(true)}>
            Supprimer mon compte
          </button>
        )}

        {peutSupprimer && confirmation && (
          <div className="alerte alerte-erreur pile-serree" role="alert">
            <strong>Supprimer définitivement ce compte ?</strong>
            <p>Vous ne pourrez plus vous connecter. Il faut d’abord un solde à zéro et aucun repas réservé.</p>
            <button type="button" className="btn btn-danger" onClick={supprimer} disabled={suppressionEnCours}>
              {suppressionEnCours ? 'Suppression…' : 'Oui, supprimer mes données'}
            </button>
            <button type="button" className="btn btn-discret" onClick={() => setConfirmation(false)} disabled={suppressionEnCours}>
              Garder mon compte
            </button>
          </div>
        )}

        <button type="button" className="btn btn-secondaire" onClick={onFermer} disabled={suppressionEnCours}>
          Fermer
        </button>
      </div>
    </div>
  )
}
