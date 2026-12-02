// Démo seulement : habiller l'appli aux couleurs d'un prospect (nom, logo, couleur, sombre ou clair), gardé sur cet appareil.
import { useState } from 'react'
import BlocReplie from './BlocReplie'
import { HABILLAGE_DEMO, RESTAURANT_PERSONNEL, changerHabillageDemo } from '../lib/etablissement'
import { t } from '../lib/langue'

const COULEUR_PAR_DEFAUT = '#9A7638'
const CLARTES = [
  { id: 'sombre', libelle: 'Maison · sombre' },
  { id: 'clair', libelle: 'Palace · clair' },
]

export default function HabillageDemo({ occupe }) {
  const [nom, setNom] = useState(HABILLAGE_DEMO.nom || '')
  const [logo, setLogo] = useState(HABILLAGE_DEMO.logo || '')
  const [couleur, setCouleur] = useState(HABILLAGE_DEMO.couleur || COULEUR_PAR_DEFAUT)
  const [avecCouleur, setAvecCouleur] = useState(Boolean(HABILLAGE_DEMO.couleur))
  const [clarte, setClarte] = useState(HABILLAGE_DEMO.clarte || 'sombre')
  const [erreur, setErreur] = useState(null)
  const habille = Object.keys(HABILLAGE_DEMO).length > 0

  function appliquer(evenement) {
    evenement.preventDefault()
    const adresseLogo = logo.trim()
    if (adresseLogo && !/^https:\/\/\S+$/.test(adresseLogo)) {
      setErreur(t('Le logo doit être une adresse qui commence par https://'))
      return
    }
    changerHabillageDemo({ nom: nom.trim(), logo: adresseLogo, couleur: avecCouleur ? couleur : '', clarte })
  }

  return (
    <BlocReplie
      titre={t('Aux couleurs du client')}
      resume={habille ? t('Habillage en cours : {nom}', { nom: HABILLAGE_DEMO.nom || t('sans nom') }) : t('Nom, logo, couleur, sombre ou clair')}
    >
      <form className="pile" onSubmit={appliquer} noValidate>
        <div className="champ">
          <label htmlFor="habillage-nom">{t('Nom affiché')}</label>
          <input id="habillage-nom" type="text" placeholder={t('Restaurant du personnel · Hôtel du Plateau')} value={nom} onChange={(e) => setNom(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="habillage-logo">{t('Adresse du logo (facultatif)')}</label>
          <input id="habillage-logo" type="url" inputMode="url" placeholder="https://…/logo.png" value={logo} onChange={(e) => setLogo(e.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="habillage-couleur">{t('Couleur des boutons')}</label>
          <div className="habillage-couleur">
            <input
              id="habillage-couleur"
              type="color"
              value={couleur}
              onChange={(e) => {
                setCouleur(e.target.value)
                setAvecCouleur(true)
              }}
            />
            <span className="mention">{avecCouleur ? couleur.toUpperCase() : t('Celle du thème')}</span>
            {avecCouleur && (
              <button type="button" className="lien-texte" onClick={() => setAvecCouleur(false)}>
                {t('Remettre celle du thème')}
              </button>
            )}
          </div>
        </div>
        {RESTAURANT_PERSONNEL && (
          <div className="segment" role="radiogroup" aria-label={t('Clarté')}>
            {CLARTES.map((option) => (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={clarte === option.id}
                className={clarte === option.id ? 'segment-option actif' : 'segment-option'}
                onClick={() => setClarte(option.id)}
              >
                {t(option.libelle)}
              </button>
            ))}
          </div>
        )}
        {erreur && <p className="mention mention-danger" role="alert">{erreur}</p>}
        <button type="submit" className="btn btn-secondaire" disabled={occupe}>
          {t('Habiller la démo')}
        </button>
        {habille && (
          <button type="button" className="lien-texte" onClick={() => changerHabillageDemo(null)} disabled={occupe}>
            {t('Revenir à l’habillage CantiJuste')}
          </button>
        )}
      </form>
    </BlocReplie>
  )
}
