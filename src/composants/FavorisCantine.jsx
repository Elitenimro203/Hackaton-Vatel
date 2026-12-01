// Bloc « Les favoris de la cantine » : les plats les mieux notés par les élèves, avec photo, note moyenne et nombre d'avis.
import { formaterNombre } from '../lib/formatage'
import Vide from './Vide'
import Icone from './Icone'
import { MOTS, RESTAURANT_PERSONNEL } from '../lib/etablissement'
import { localeCourante, t } from '../lib/langue'

function formaterNote(note) {
  return Number(note).toLocaleString(localeCourante(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export default function FavorisCantine({ favoris, onVoirMenus }) {
  return (
    <section className="pile" aria-labelledby="titre-favoris">
      <h2 id="titre-favoris" className="titre-pilotage">{t(RESTAURANT_PERSONNEL ? 'Les favoris du restaurant' : 'Les favoris de la cantine')}</h2>

      {favoris.length === 0 ? (
        <Vide
          icone="etoile"
          titre={t('Pas encore d’avis')}
          texte={t('Les notes des {convives} apparaîtront ici après les premiers repas.', { convives: t(MOTS.convives) })}
          libelleBouton={t('Voir les menus')}
          onAction={onVoirMenus}
        />
      ) : (
        <ul className="favoris-liste">
          {favoris.map((favori) => (
            <li key={favori.plat} className="carte favori">
              <div className="photo favori-photo">
                {favori.photo_url && <img src={favori.photo_url} alt="" loading="lazy" />}
              </div>
              <div className="favori-texte">
                <h3 className="nom-plat">{favori.plat}</h3>
                <span className="favori-note">
                  <Icone nom="etoile" className="icone-etoile" /> {formaterNote(favori.note)}
                  <span className="masque-visuel"> {t('sur 5')}</span>
                </span>
                <span className="mention">{t('{nombre} avis', { nombre: formaterNombre(favori.nombre_avis) })}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
