// En-tête des écrans connectés : logo texte à gauche ; à droite, la pastille du prénom qui ouvre le panneau du compte (déconnexion).
import { useCallback, useState } from 'react'
import { initiales, prenomAffiche } from '../lib/formatage'
import FenetreCompte from './FenetreCompte'
import { NOM_ETABLISSEMENT } from '../lib/etablissement'
import { t } from '../lib/langue'

export default function EnTete({ profil, afficherToast }) {
  const [compteOuvert, setCompteOuvert] = useState(false)
  const prenom = prenomAffiche(profil?.nom)
  const fermer = useCallback(() => setCompteOuvert(false), [])

  return (
    <header className="entete">
      <div className="logo">
        Canti<em>Juste</em>
        <span className="surtitre">{t(NOM_ETABLISSEMENT)}</span>
      </div>
      {profil && (
        <button
          type="button"
          className="entete-prenom entete-compte"
          onClick={() => setCompteOuvert(true)}
          aria-haspopup="dialog"
          aria-expanded={compteOuvert}
          aria-label={prenom ? t('Mon compte : {prenom}', { prenom }) : t('Mon compte')}
        >
          <span className="entete-avatar" aria-hidden="true">{initiales(profil.nom)}</span>
          <span className="entete-prenom-texte">{prenom || t('Compte')}</span>
        </button>
      )}
      {compteOuvert && <FenetreCompte profil={profil} afficherToast={afficherToast} onFermer={fermer} />}
    </header>
  )
}
