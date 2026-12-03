// Passeport alimentaire du profil (même style que la carte cantine) ; le toucher ouvre le formulaire dans un panneau du bas.
import { useCallback, useEffect, useState } from 'react'
import { listerAutresAllergies } from '../lib/regimes'
import PasseportAlimentaire from './PasseportAlimentaire'
import ProfilAlimentaire from './ProfilAlimentaire'
import Icone from './Icone'
import '../allergies.css'
import { t } from '../lib/langue'

export function FenetreProfilAlimentaire({ eleve, afficherToast, onEnregistre, onFermer, pourParent }) {
  const prenom = eleve.nom.trim().split(' ')[0]

  // Échap ferme le panneau
  useEffect(() => {
    function surTouche(evenement) {
      if (evenement.key === 'Escape') onFermer()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [onFermer])

  return (
    <div className="voile" onClick={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="fenetre-bas pile fenetre-profil" role="dialog" aria-modal="true" aria-labelledby={`titre-profil-${eleve.id}`}>
        <div className="espace-entre">
          <span className="surtitre">{pourParent ? t('Profil de {prenom}', { prenom }) : t('Ton profil')}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label={t('Fermer')}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id={`titre-profil-${eleve.id}`}>{t('Allergies et régime')}</h2>
        <ProfilAlimentaire eleve={eleve} afficherToast={afficherToast} onEnregistre={onEnregistre} onFermer={onFermer} pourParent={pourParent} />
      </div>
    </div>
  )
}

export default function CarteProfilAlimentaire({ eleve, afficherToast, onEnregistre, pourParent = false }) {
  const [ouvert, setOuvert] = useState(false)
  const fermer = useCallback(() => setOuvert(false), [])

  return (
    <>
      <PasseportAlimentaire
        nom={eleve.nom}
        allergies={eleve.allergies || []}
        autres={listerAutresAllergies(eleve.autre_allergie)}
        regime={eleve.regime}
        onModifier={() => setOuvert(true)}
      />
      {ouvert && (
        <FenetreProfilAlimentaire eleve={eleve} afficherToast={afficherToast} onEnregistre={onEnregistre} onFermer={fermer} pourParent={pourParent} />
      )}
    </>
  )
}
