// Un plat au choix du jour, en ligne : vignette, nom, puis une seule ligne utile (ton repas et ton heure, l'allergie, pourquoi il est grisé, ou le prix) ; toucher ouvre la fiche ou le ticket.
import { libellePrix } from '../lib/menus'
import { problemeDuPlat } from '../lib/allergenes'
import { formaterCreneau } from '../lib/formatage'
import Icone from './Icone'
import { t } from '../lib/langue'

// etat : 'libre' (on peut réserver), 'reserve' (c'est son repas du jour), 'autre' (il a déjà choisi un autre plat), 'ferme'
export default function ChoixPlat({ menu, profil, etat = 'libre', creneau, onOuvrir }) {
  const probleme = problemeDuPlat(menu, profil)
  const classes = ['choix-plat', etat === 'reserve' && 'choix-plat-reserve', etat === 'autre' && 'choix-plat-eteint', etat === 'ferme' && 'choix-plat-ferme']
    .filter(Boolean)
    .join(' ')

  let ligne = <span className="mention">{libellePrix(menu, profil)}</span>
  if (etat === 'reserve') {
    ligne = (
      <span className="mention texte-feuille avec-icone">
        <Icone nom="coche" />
        {creneau ? t('Ton repas · {heure}', { heure: formaterCreneau(creneau) }) : t('Ton repas du jour')}
      </span>
    )
  } else if (probleme) {
    ligne = <span className="mention-danger"><Icone nom="alerte" /> {t('{probleme} · ton allergie', { probleme })}</span>
  } else if (etat === 'autre') {
    ligne = <span className="mention">{t('Un repas par jour : annule le tien pour changer')}</span>
  } else if (etat === 'ferme') {
    ligne = <span className="mention">{t('Fermé')}</span>
  }

  return (
    <button type="button" className={classes} onClick={() => onOuvrir(menu)} disabled={etat === 'autre'}>
      <span className="choix-plat-vignette">
        {menu.photo_url ? <img src={menu.photo_url} alt="" loading="lazy" decoding="async" /> : <Icone nom="a-table" />}
      </span>
      <span className="choix-plat-texte">
        <span className="nom-plat choix-plat-nom">{menu.plat}</span>
        {ligne}
      </span>
      {etat === 'reserve' && (
        <span className="choix-plat-action">
          {t('Ticket')}
          <Icone nom="fleche-droite" />
        </span>
      )}
    </button>
  )
}
