// Création de compte : prénom, nom, e-mail, mot de passe et profil (Élève, Employé ou Parent, jamais admin ; Collaborateur sans choix au restaurant du personnel), avec un message clair pour ce qui manque.
import { useState } from 'react'
import { creerCompte } from '../lib/authentification'
import FenetreConfidentialite from '../composants/FenetreConfidentialite'
import { formaterMontant } from '../lib/formatage'
import Icone from '../composants/Icone'
import ChampMotDePasse from '../composants/ChampMotDePasse'
import { t } from '../lib/langue'
import { RESTAURANT_PERSONNEL } from '../lib/etablissement'

const PROFILS = [
  { valeur: 'eleve', titre: 'Élève', prix: 1000 },
  { valeur: 'employe', titre: 'Employé', prix: 1500 },
  { valeur: 'parent', titre: 'Parent', detail: 'Suivi & recharge' },
]

export default function Inscription({ onRetour, afficherToast }) {
  const [prenom, setPrenom] = useState('')
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  // Au restaurant du personnel, pas de choix : tout le monde s'inscrit comme collaborateur (tarif employé)
  const [profil, setProfil] = useState(RESTAURANT_PERSONNEL ? 'employe' : 'eleve')
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [consentement, setConsentement] = useState(false)
  const [politiqueOuverte, setPolitiqueOuverte] = useState(false)

  // Le premier point qui manque, dit simplement (le bouton reste actif pour qu'on sache quoi corriger)
  function pointManquant() {
    if (!prenom.trim() || !nom.trim()) return t('Écris ton prénom et ton nom.')
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return t('Écris une adresse e-mail valide.')
    if (motDePasse.length < 8) return t('Ton mot de passe doit faire au moins 8 caractères.')
    if (!consentement) return t('Coche la case sur tes données pour continuer.')
    return null
  }

  async function inscrire(evenement) {
    evenement.preventDefault()
    const manque = pointManquant()
    setErreur(manque)
    if (manque) return
    setEnvoiEnCours(true)
    const resultat = await creerCompte({ prenom, nom, email, motDePasse, profil, consentement })
    setEnvoiEnCours(false)

    if (resultat.erreur) {
      setErreur(resultat.erreur)
    } else if (resultat.connecte) {
      afficherToast(t('Bienvenue, {prenom} !', { prenom: prenom.trim() }))
    } else {
      afficherToast(t('Compte créé. Confirme ton e-mail, puis connecte-toi.'))
      onRetour()
    }
  }

  return (
    <main className="page page-inscription">
      <header className="entete">
        <button type="button" className="btn-retour" onClick={onRetour} aria-label={t('Retour à la connexion')}>
          <Icone nom="retour" />
        </button>
        <div className="logo">
          Canti<em>Juste</em>
        </div>
      </header>

      <div>
        <h1>{t('Ta place à table.')}</h1>
        <p className="aide">{t('Un compte, des repas qui te ressemblent.')}</p>
      </div>

      <form className="pile" onSubmit={inscrire} noValidate>
        <div className="champs-nom">
          <div className="champ">
            <label htmlFor="prenom-inscription">{t('Ton prénom')}</label>
            <input
              id="prenom-inscription"
              type="text"
              autoComplete="given-name"
              placeholder={t('Awa')}
              value={prenom}
              onChange={(e) => setPrenom(e.target.value)}
              required
            />
          </div>
          <div className="champ">
            <label htmlFor="nom-inscription">{t('Ton nom')}</label>
            <input
              id="nom-inscription"
              type="text"
              autoComplete="family-name"
              placeholder={t('Koné')}
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              required
            />
          </div>
        </div>
        <p className="mention">{t('On t’appellera par ton prénom dans l’appli.')}</p>

        <div className="champ">
          <label htmlFor="email-inscription">{t('Ton adresse e-mail')}</label>
          <div className="champ-icone">
            <Icone nom="mail" />
            <input
              id="email-inscription"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder={t('awa.kone@exemple.ci')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        <ChampMotDePasse
          id="mdp-inscription"
          libelle={t('Ton mot de passe')}
          valeur={motDePasse}
          onChange={setMotDePasse}
          autoComplete="new-password"
          placeholder={t('8 caractères minimum')}
        />

        {!RESTAURANT_PERSONNEL && (
          <div className="champ">
            <span className="champ-libelle" id="titre-profil">{t('Tu es…')}</span>
            <div className="choix-grille choix-grille-3" role="radiogroup" aria-labelledby="titre-profil">
              {PROFILS.map((option) => (
                <label key={option.valeur} className="choix choix-safran">
                  <input
                    type="radio"
                    name="profil"
                    value={option.valeur}
                    checked={profil === option.valeur}
                    onChange={() => setProfil(option.valeur)}
                  />
                  <span className={profil === option.valeur ? 'texte-safran' : undefined}>{t(option.titre)}</span>
                  <span className="choix-detail">{option.prix ? t('{montant} / repas', { montant: formaterMontant(option.prix) }) : t(option.detail)}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {erreur && (
          <div className="alerte alerte-erreur" role="alert">
            <Icone nom="alerte" />
            <div>
              <strong>{t('Inscription impossible')}</strong>
              <p>{erreur}</p>
            </div>
          </div>
        )}

        <label className="case-consentement">
          <input type="checkbox" checked={consentement} onChange={(e) => setConsentement(e.target.checked)} />
          <span>
            {t(RESTAURANT_PERSONNEL ? 'J’accepte que le restaurant garde mes données, y compris mes allergies, pour gérer mes repas.' : 'J’accepte que la cantine garde mes données, y compris mes allergies, pour gérer mes repas.')}{' '}
            <button type="button" className="lien-texte" onClick={() => setPolitiqueOuverte(true)}>
              {t('Lire la politique de confidentialité')}
            </button>
          </span>
        </label>

        <button type="submit" className="btn" disabled={envoiEnCours}>
          {envoiEnCours ? t('Création…') : t('Créer mon compte')}
        </button>
      </form>
      {politiqueOuverte && <FenetreConfidentialite onFermer={() => setPolitiqueOuverte(false)} />}
    </main>
  )
}
