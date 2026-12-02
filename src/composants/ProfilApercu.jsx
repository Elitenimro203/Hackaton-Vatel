// Profil de l'élève en Appétit (maquette v2) : passeport alimentaire en une carte courte, puis langue, parents liés et déconnexion en lignes.
import { useCallback, useEffect, useState } from 'react'
import { trouverAllergene } from '../lib/allergenes'
import { listerAutresAllergies, trouverRegime } from '../lib/regimes'
import { chargerMesParents } from '../lib/enfants'
import { seDeconnecter } from '../lib/authentification'
import { FenetreProfilAlimentaire } from './CarteProfilAlimentaire'
import InvitationParent from './InvitationParent'
import ChoixLangue from './ChoixLangue'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function ProfilApercu({ profil, afficherToast, onProfilModifie }) {
  const [editionOuverte, setEditionOuverte] = useState(false)
  const [parentsOuverts, setParentsOuverts] = useState(false)
  const [nombreParents, setNombreParents] = useState(null)
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false)
  const fermerEdition = useCallback(() => setEditionOuverte(false), [])

  useEffect(() => {
    let actif = true
    chargerMesParents().then((resultat) => {
      if (actif) setNombreParents(resultat.parents.length)
    })
    return () => {
      actif = false
    }
  }, [])

  const allergies = [
    ...(profil.allergies || []).map((valeur) => trouverAllergene(valeur).libelle),
    ...listerAutresAllergies(profil.autre_allergie).map((texte) => texte.charAt(0).toUpperCase() + texte.slice(1)),
  ]
  const aUnRegime = Boolean(profil.regime) && profil.regime !== 'aucun'
  const regime = aUnRegime ? trouverRegime(profil.regime).libelle.toLowerCase() : t('aucun')

  async function deconnecter() {
    setDeconnexionEnCours(true)
    const erreur = await seDeconnecter()
    setDeconnexionEnCours(false)
    if (erreur) afficherToast(erreur, 'erreur')
  }

  return (
    <div className="pile profil-v2">
      <section className="carte profil-passeport-v2" aria-labelledby="titre-passeport-v2">
        <div className="espace-entre">
          <h2 id="titre-passeport-v2" className="carte-titre">{t('Ton passeport alimentaire')}</h2>
          <button type="button" className="btn-lien" onClick={() => setEditionOuverte(true)} aria-haspopup="dialog">
            {t('Modifier')}
          </button>
        </div>
        <ul className="profil-pastilles-v2">
          {allergies.map((nom) => (
            <li key={nom} className="badge badge-erreur">{nom}</li>
          ))}
          <li className="badge badge-neutre">{t('Régime : {regime}', { regime })}</li>
        </ul>
        <p className="mention">
          {allergies.length > 0
            ? t('La cuisine voit tes allergies avec ton code. Un plat à risque te propose son remplacement.')
            : t('Aucune allergie notée. Si ça change, touche « Modifier » : la cuisine le verra dès ton prochain repas.')}
        </p>
      </section>

      <ul className="profil-lignes-v2">
        <li className="profil-ligne-v2">
          <span>{t('Langue')}</span>
          <ChoixLangue compact />
        </li>
        <li>
          <button type="button" className="profil-ligne-v2" onClick={() => setParentsOuverts(!parentsOuverts)} aria-expanded={parentsOuverts}>
            <span>{t('Mes parents liés')}</span>
            <span className="profil-ligne-v2-valeur">
              {nombreParents ?? '…'}
              <Icone nom={parentsOuverts ? 'chevron-bas' : 'fleche-droite'} />
            </span>
          </button>
        </li>
        {parentsOuverts && (
          <li className="profil-parents-v2">
            <InvitationParent profil={profil} afficherToast={afficherToast} />
          </li>
        )}
        <li>
          <button type="button" className="profil-ligne-v2 profil-ligne-v2-discrete" onClick={deconnecter} disabled={deconnexionEnCours}>
            {deconnexionEnCours ? t('Déconnexion…') : t('Se déconnecter')}
          </button>
        </li>
      </ul>

      {editionOuverte && (
        <FenetreProfilAlimentaire eleve={profil} afficherToast={afficherToast} onEnregistre={onProfilModifie} onFermer={fermerEdition} />
      )}
    </div>
  )
}
