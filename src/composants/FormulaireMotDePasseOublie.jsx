// Mot de passe oublié : on envoie un lien par e-mail, puis on dit quoi faire ensuite, sans révéler si le compte existe.
import { useState } from 'react'
import { envoyerLienMotDePasse } from '../lib/authentification'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function FormulaireMotDePasseOublie({ email, onEmail, onRetour }) {
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [adresseEnvoyee, setAdresseEnvoyee] = useState(null)

  async function envoyer(evenement) {
    evenement.preventDefault()
    setErreur(null)
    setEnvoiEnCours(true)
    const message = await envoyerLienMotDePasse(email)
    setEnvoiEnCours(false)
    if (message) setErreur(message)
    else setAdresseEnvoyee(email.trim().toLowerCase())
  }

  if (adresseEnvoyee) {
    return (
      <div className="pile envoi-reussi" role="status">
        <span className="envoi-reussi-icone">
          <Icone nom="mail" />
        </span>
        <div>
          <h2 className="titre-accueil">{t('Regarde ta boîte mail')}</h2>
          <p className="aide">
            {t('Si un compte existe avec')} <strong className="texte-creme">{adresseEnvoyee}</strong>
            {t(', un lien vient d’y partir. Ouvre-le sur ce téléphone pour choisir un nouveau mot de passe.')}
          </p>
        </div>
        <p className="mention">{t('Rien reçu après 2 minutes ? Regarde dans les courriers indésirables, ou demande un nouveau lien.')}</p>
        <button type="button" className="btn btn-secondaire" onClick={onRetour}>
          {t('Revenir à la connexion')}
        </button>
        <button type="button" className="btn btn-discret" onClick={() => setAdresseEnvoyee(null)}>
          {t('Renvoyer un lien')}
        </button>
      </div>
    )
  }

  return (
    <form className="pile" onSubmit={envoyer} noValidate>
      <button type="button" className="lien-retour" onClick={onRetour}>
        <Icone nom="retour" />
        {t('Connexion')}
      </button>

      <div>
        <h2 className="titre-accueil">{t('Mot de passe oublié ?')}</h2>
        <p className="aide">{t('Ça arrive. Donne ton e-mail : on t’envoie un lien pour en choisir un nouveau.')}</p>
      </div>

      <div className="champ">
        <label htmlFor="email-oubli">{t('Adresse e-mail')}</label>
        <div className="champ-icone">
          <Icone nom="mail" />
          <input
            id="email-oubli"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder={t('awa.kone@exemple.ci')}
            value={email}
            onChange={(evenement) => onEmail(evenement.target.value)}
            required
          />
        </div>
      </div>

      {erreur && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Envoi impossible')}</strong>
            <p>{erreur}</p>
          </div>
        </div>
      )}

      <button type="submit" className="btn" disabled={envoiEnCours || !email}>
        {envoiEnCours ? t('Envoi…') : t('Recevoir le lien')}
      </button>
    </form>
  )
}
