// « Pas envie ? » sur la fiche du plat : les autres plats du même jour, pour changer en un toucher sans revenir à la carte.
import { useEffect, useState } from 'react'
import { chargerMenusEntre, libellePrix } from '../lib/menus'
import { problemeDuPlat } from '../lib/allergenes'
import { formaterNomJour } from '../lib/formatage'
import PhotoPlat from './PhotoPlat'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function AutresPlatsDuJour({ menu, profil, onChoisir }) {
  const [autresPlats, setAutresPlats] = useState([])

  useEffect(() => {
    let actif = true
    chargerMenusEntre(menu.jour, menu.jour).then((resultat) => {
      if (actif) setAutresPlats(resultat.menus.filter((autre) => autre.id !== menu.id))
    })
    return () => {
      actif = false
    }
  }, [menu.id, menu.jour])

  // Un seul plat ce jour-là : rien à proposer, le bloc ne s'affiche pas
  if (autresPlats.length === 0) return null

  return (
    <div className="autres-plats">
      <h2 className="autres-plats-titre">{t('Pas envie ? Les autres plats de {jour}', { jour: formaterNomJour(menu.jour) })}</h2>
      <ul className="autres-plats-liste">
        {autresPlats.map((autre) => {
          const probleme = problemeDuPlat(autre, profil)
          return (
            <li key={autre.id}>
              <button
                type="button"
                className={probleme ? 'autre-plat autre-plat-risque' : 'autre-plat'}
                onClick={() => onChoisir(autre)}
              >
                <span className="autre-plat-photo">
                  <PhotoPlat adresse={autre.photo_url} nomPlat={autre.plat} />
                </span>
                <span className="autre-plat-texte">
                  <span className="nom-plat autre-plat-nom">{autre.plat}</span>
                  {probleme ? (
                    <span className="autre-plat-etat texte-alerte">{t('{probleme} · pas pour toi', { probleme })}</span>
                  ) : (
                    <span className="autre-plat-etat autre-plat-ok">{t('Bon pour toi · {prix}', { prix: libellePrix(autre, profil) })}</span>
                  )}
                </span>
                <Icone nom="fleche-droite" className="autre-plat-fleche" />
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
