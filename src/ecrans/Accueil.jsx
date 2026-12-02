// Page d'accueil avant connexion : photo (propre au thème) et accroche, carte de connexion (ou mot de passe oublié), comptes de démo, puis sur demande le choix école / restaurant du personnel et l'habillage aux couleurs du client (mode démo seulement) et 3 atouts ; photo à gauche et formulaire à droite sur ordinateur.
import { useEffect, useState } from 'react'
import { COMPTES_DEMO, MOT_DE_PASSE_DEMO, lienRecuperationExpire, seConnecter } from '../lib/authentification'
import FormulaireConnexion from '../composants/FormulaireConnexion'
import FormulaireMotDePasseOublie from '../composants/FormulaireMotDePasseOublie'
import Icone from '../composants/Icone'
import ChoixLangue from '../composants/ChoixLangue'
import FenetreConfidentialite from '../composants/FenetreConfidentialite'
import FenetreSecurite from '../composants/FenetreSecurite'
import { MODE_DEMO, NOM_ETABLISSEMENT, PHOTO_ACCUEIL, RESTAURANT_PERSONNEL, THEME, changerVitrineDemo } from '../lib/etablissement'
import { VERSION_APPLI } from '../lib/version'
import { t } from '../lib/langue'
import Logo from '../composants/Logo'
import HabillageDemo from '../composants/HabillageDemo'

const ATOUTS = [
  { icone: 'pousse', texte: 'Moins de gaspillage' },
  { icone: 'bouclier', texte: 'Allergies protégées' },
  { icone: 'telephone', texte: 'Zéro ticket papier' },
]

const ICONES_DEMO = { eleve: 'profil', parent: 'enfants', cantine: 'service', admin: 'pilotage' }

// Au restaurant du personnel, pas d'espace parent, et l'élève de démo devient un collaborateur
const COMPTES_A_AFFICHER = RESTAURANT_PERSONNEL
  ? COMPTES_DEMO.filter((compte) => compte.role !== 'parent').map((compte) =>
      compte.role === 'eleve' ? { ...compte, libelle: 'Collaborateur' } : compte,
    )
  : COMPTES_DEMO

const VITRINES_DEMO = [
  { id: 'ecole', libelle: 'École' },
  { id: 'personnel', libelle: 'Restaurant du personnel' },
]

// Sur téléphone, on arrive sur la vitrine (photo, promesse, démo) ; le formulaire s'ouvre d'un toucher. Sur ordinateur, il est là tout de suite.
function vueDeDepart() {
  return window.matchMedia('(min-width: 1024px)').matches ? 'connexion' : 'vitrine'
}

export default function Accueil({ onCreerCompte, afficherToast }) {
  const [vue, setVue] = useState(vueDeDepart)
  const [email, setEmail] = useState('')
  const [connexionEnCours, setConnexionEnCours] = useState(false)
  const [roleDemoEnCours, setRoleDemoEnCours] = useState(null)
  const [politiqueOuverte, setPolitiqueOuverte] = useState(false)
  const [securiteOuverte, setSecuriteOuverte] = useState(false)
  // Le choix de vitrine et l'habillage client restent repliés : l'accueil montre d'abord la promesse et les 4 comptes
  const [optionsDemo, setOptionsDemo] = useState(false)

  // Lien « mot de passe oublié » trop vieux ou déjà utilisé : on le dit et on propose d'en redemander un
  useEffect(() => {
    if (lienRecuperationExpire()) {
      setVue('oubli')
      afficherToast(t('Ce lien a expiré. Demande un nouveau lien.'), 'erreur')
    }
  }, [afficherToast])

  async function connecterDemo(compte) {
    setRoleDemoEnCours(compte.role)
    const message = await seConnecter(compte.email, MOT_DE_PASSE_DEMO)
    setRoleDemoEnCours(null)
    if (message) afficherToast(t('Compte {compte} indisponible : {message}', { compte: t(compte.libelle), message }), 'erreur')
  }

  const occupe = connexionEnCours || roleDemoEnCours !== null

  const listeAtouts = (
    <ul className="atouts-ligne liste">
      {ATOUTS.map((atout) => (
        <li key={atout.texte} className="atout-mini">
          <Icone nom={atout.icone} />
          {t(atout.texte)}
        </li>
      ))}
    </ul>
  )

  return (
    <main className="page page-connexion">
      <section className={vue === 'vitrine' ? 'hero hero-connexion hero-vitrine' : 'hero hero-connexion'}>
        <ChoixLangue compact />
        <img
          className="hero-photo"
          src={PHOTO_ACCUEIL}
          alt={THEME === 'appetit' ? t('Poisson braisé, attiéké et sauce pimentée') : t('La salle du restaurant')}
        />
        <Logo />
        <span className="surtitre">{NOM_ETABLISSEMENT}</span>
        <h1 className="hero-accroche">
          {t('Le bon repas,')} <em>{t('pour la bonne personne,')}</em> {t('en bonne quantité.')}
        </h1>
      </section>

      <div className="connexion-colonne">

        {vue === 'vitrine' ? (
          <section className="pile vitrine-accueil">
            {listeAtouts}
            <button type="button" className="btn" onClick={() => setVue('connexion')} disabled={occupe}>
              {t('Ça me donne faim · se connecter')}
            </button>
          </section>
        ) : (
        <section className="carte-connexion" aria-live="polite">
          {vue === 'connexion' ? (
            <FormulaireConnexion
              email={email}
              onEmail={setEmail}
              occupe={occupe}
              onOccupe={setConnexionEnCours}
              onMotDePasseOublie={() => setVue('oubli')}
              onCreerCompte={onCreerCompte}
            />
          ) : (
            <FormulaireMotDePasseOublie email={email} onEmail={setEmail} onRetour={() => setVue('connexion')} />
          )}
        </section>
        )}

        {MODE_DEMO && (
          <section className="demo-rapide pile-serree">
            <p className="mention demo-invite">{t('Ou essaie la démo, en un toucher')}</p>
            <div className="demo-grille demo-grille-ligne">
              {COMPTES_A_AFFICHER.map((compte) => (
                <button
                  key={compte.role}
                  type="button"
                  className="btn btn-secondaire btn-demo"
                  onClick={() => connecterDemo(compte)}
                  disabled={occupe}
                  title={compte.email}
                >
                  <Icone nom={ICONES_DEMO[compte.role]} />
                  {roleDemoEnCours === compte.role ? t('…') : t(compte.libelle)}
                </button>
              ))}
            </div>
            {optionsDemo ? (
              <div className="pile demo-options">
                <div className="segment segment-vitrine" role="radiogroup" aria-label={t('Type de restaurant de la démo')}>
                  {VITRINES_DEMO.map((vitrine) => {
                    const choisie = (vitrine.id === 'personnel') === RESTAURANT_PERSONNEL
                    return (
                      <button
                        key={vitrine.id}
                        type="button"
                        role="radio"
                        aria-checked={choisie}
                        className={choisie ? 'segment-option actif' : 'segment-option'}
                        onClick={() => !choisie && changerVitrineDemo(vitrine.id)}
                        disabled={occupe}
                      >
                        {t(vitrine.libelle)}
                      </button>
                    )
                  })}
                </div>
                <HabillageDemo occupe={occupe} />
              </div>
            ) : (
              <button type="button" className="btn-lien demo-options-lien" onClick={() => setOptionsDemo(true)}>
                {t('Autre vitrine ou couleurs du client')}
              </button>
            )}
          </section>
        )}

        {vue !== 'vitrine' && listeAtouts}

        <footer className="pied-page">
          CantiJuste · {NOM_ETABLISSEMENT} ·{' '}
          <button type="button" className="lien-texte" onClick={() => setPolitiqueOuverte(true)}>
            {t('Confidentialité')}
          </button> ·{' '}
          <button type="button" className="lien-texte" onClick={() => setSecuriteOuverte(true)}>
            {t('Sécurité')}
          </button>
          <span className="version-appli">{VERSION_APPLI}</span>
        </footer>
      </div>
      {politiqueOuverte && <FenetreConfidentialite onFermer={() => setPolitiqueOuverte(false)} />}
      {securiteOuverte && <FenetreSecurite onFermer={() => setSecuriteOuverte(false)} />}
    </main>
  )
}
