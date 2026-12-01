// Écran ouvert depuis le lien « mot de passe oublié » : on choisit un nouveau mot de passe, puis on arrive dans son espace.
import { useState } from 'react'
import { changerMotDePasse } from '../lib/authentification'
import ChampMotDePasse from '../composants/ChampMotDePasse'
import Icone from '../composants/Icone'
import { NOM_ETABLISSEMENT } from '../lib/etablissement'
import { t } from '../lib/langue'

export default function NouveauMotDePasse({ afficherToast, onTermine }) {
  const [motDePasse, setMotDePasse] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)

  async function enregistrer(evenement) {
    evenement.preventDefault()
    setErreur(null)
    if (motDePasse !== confirmation) {
      setErreur(t('Les deux mots de passe ne sont pas identiques.'))
      return
    }
    setEnvoiEnCours(true)
    const message = await changerMotDePasse(motDePasse)
    setEnvoiEnCours(false)
    if (message) {
      setErreur(message)
      return
    }
    afficherToast(t('Mot de passe changé. Bon appétit !'))
    onTermine()
  }

  return (
    <main className="page">
      <header className="entete">
        <div className="logo">
          Canti<em>Juste</em>
          <span className="surtitre">{NOM_ETABLISSEMENT}</span>
        </div>
      </header>

      <section className="carte-connexion carte-connexion-seule">
        <form className="pile" onSubmit={enregistrer} noValidate>
          <span className="envoi-reussi-icone">
            <Icone nom="cle" />
          </span>
          <div>
            <h1 className="titre-accueil">{t('Nouveau mot de passe')}</h1>
            <p className="aide">{t('Choisis-en un que tu n’utilises nulle part ailleurs.')}</p>
          </div>

          <ChampMotDePasse
            id="nouveau-mdp"
            libelle={t('Nouveau mot de passe')}
            valeur={motDePasse}
            onChange={setMotDePasse}
            autoComplete="new-password"
            aide={t('8 caractères minimum.')}
          />
          <ChampMotDePasse
            id="confirmation-mdp"
            libelle={t('Confirme-le')}
            valeur={confirmation}
            onChange={setConfirmation}
            autoComplete="new-password"
          />

          {erreur && (
            <div className="alerte alerte-erreur" role="alert">
              <Icone nom="alerte" />
              <div>
                <strong>{t('Mot de passe non changé')}</strong>
                <p>{erreur}</p>
              </div>
            </div>
          )}

          <button type="submit" className="btn" disabled={envoiEnCours || !motDePasse || !confirmation}>
            {envoiEnCours ? t('Enregistrement…') : t('Enregistrer et continuer')}
          </button>
        </form>
      </section>
    </main>
  )
}
