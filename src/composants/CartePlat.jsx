// Carte d'un plat dans le carrousel de « À table » : photo, nom, pastille (réservé, allergène ou « Pour toi »), combien l'ont choisi, prix et bouton +.
import { libellePrix, partEtablissement } from '../lib/menus'
import { formaterMontant } from '../lib/formatage'
import { problemeDuPlat } from '../lib/allergenes'
import { formaterChoix } from '../lib/choixDuJour'
import Icone from './Icone'
import { t } from '../lib/langue'
import { THEME } from '../lib/etablissement'

// Maison et Palace : « Réserver → » écrit en toutes lettres à la place du bouton +
const ACTION_EN_TEXTE = THEME !== 'appetit'

// etat : 'libre', 'reserve' (son repas de ce jour) ou 'autre' (il a déjà choisi un autre plat ce jour-là)
export default function CartePlat({ menu, profil, etat, nombreChoix, onOuvrir }) {
  const probleme = problemeDuPlat(menu, profil)
  const choix = formaterChoix(nombreChoix)
  const partHotel = partEtablissement(menu, profil)
  const classes = ['carte-plat', etat === 'reserve' && 'carte-plat-reserve', etat === 'autre' && 'carte-plat-eteinte'].filter(Boolean).join(' ')

  return (
    <button type="button" className={classes} onClick={(evenement) => onOuvrir(menu, evenement)} disabled={etat === 'autre'}>
      <span className="carte-plat-photo">
        {menu.photo_url ? <img src={menu.photo_url} alt="" decoding="async" /> : <Icone nom="a-table" />}
        {choix && <span className="carte-plat-choix"><Icone nom="flamme" />{choix}</span>}
      </span>
      <span className="carte-plat-corps">
        <span className="carte-plat-nom">{menu.plat}</span>
        {menu.description && <span className="carte-plat-description">{menu.description}</span>}
        {etat === 'reserve' && <span className="pastille-mini pastille-mini-ok"><Icone nom="coche" />{t('Ton repas')}</span>}
        {etat !== 'reserve' && probleme && <span className="pastille-mini pastille-mini-danger"><Icone nom="alerte" />{probleme}</span>}
        {etat !== 'reserve' && !probleme && <span className="pastille-mini pastille-mini-ok"><Icone nom="bouclier" />{t('Pour toi')}</span>}
        <span className="carte-plat-bas">
          <span className="carte-plat-prix-bloc">
            <span className="carte-plat-prix">{libellePrix(menu, profil)}</span>
            {partHotel > 0 && <span className="mention">{t('établissement : {montant}', { montant: formaterMontant(partHotel) })}</span>}
          </span>
          {ACTION_EN_TEXTE ? (
            etat !== 'autre' && (
              <span className="carte-plat-action">
                {etat === 'reserve' ? t('Voir mon ticket') : t('Réserver')}
                <Icone nom="fleche-droite" />
              </span>
            )
          ) : (
            <span className="carte-plat-plus" aria-hidden="true">{etat === 'reserve' ? <Icone nom="recu" /> : <Icone nom="plus" />}</span>
          )}
        </span>
      </span>
    </button>
  )
}
