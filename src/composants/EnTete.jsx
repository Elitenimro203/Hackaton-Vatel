// En-tête des écrans connectés : logo à gauche ; à droite, la pastille du compte (prénom, ou solde de l'élève en Maison et Palace) qui ouvre le panneau du compte.
import { useCallback, useState } from 'react'
import { formaterMontant, initiales, prenomAffiche } from '../lib/formatage'
import FenetreCompte from './FenetreCompte'
import { NOM_ETABLISSEMENT, THEME } from '../lib/etablissement'
import Icone from './Icone'
import { t } from '../lib/langue'
import Logo from './Logo'

export default function EnTete({ profil, afficherToast }) {
  const [compteOuvert, setCompteOuvert] = useState(false)
  const prenom = prenomAffiche(profil?.nom)
  const fermer = useCallback(() => setCompteOuvert(false), [])
  // Maison et Palace : l'élève voit son solde en haut, comme sur les maquettes
  const afficherSolde = THEME !== 'appetit' && profil?.role === 'eleve' && profil.solde != null

  return (
    <header className="entete">
      <Logo surtitre={THEME === 'appetit' ? t(NOM_ETABLISSEMENT) : null} />
      {profil && (
        <button
          type="button"
          className="entete-prenom entete-compte"
          onClick={() => setCompteOuvert(true)}
          aria-haspopup="dialog"
          aria-expanded={compteOuvert}
          aria-label={prenom ? t('Mon compte : {prenom}', { prenom }) : t('Mon compte')}
        >
          {afficherSolde ? (
            <>
              <Icone nom="portefeuille" />
              <span className="entete-prenom-texte">{formaterMontant(Number(profil.solde))}</span>
            </>
          ) : (
            <>
              <span className="entete-avatar" aria-hidden="true">{initiales(profil.nom)}</span>
              <span className="entete-prenom-texte">{prenom || t('Compte')}</span>
            </>
          )}
        </button>
      )}
      {compteOuvert && <FenetreCompte profil={profil} afficherToast={afficherToast} onFermer={fermer} />}
    </header>
  )
}
