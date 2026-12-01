// Carte « À surveiller » (rouge s'il y a quelqu'un, calme sinon) des Commandes du jour : convives avec allergies, régime ou autre allergie, et plats à risque.
import { trouverAllergene } from '../lib/allergenes'
import { trouverRegime } from '../lib/regimes'
import { formaterCodeRetrait, formaterDate } from '../lib/formatage'
import Icone from './Icone'
import '../allergies.css'
import { MOTS } from '../lib/etablissement'
import { t } from '../lib/langue'

function estARisque(ligne) {
  return ligne.risques.length > 0 || Boolean(ligne.conflit_regime)
}

function phraseResume(lignes) {
  if (lignes.length === 0) return t('Aucun convive avec allergie ou régime n’a réservé pour ce service.')
  const nombreARisque = lignes.filter(estARisque).length
  const modele = lignes.length > 1 ? '{nombre} convives à surveiller, dont {risque} avec un plat à risque.' : '{nombre} convive à surveiller, dont {risque} avec un plat à risque.'
  return t(modele, { nombre: lignes.length, risque: nombreARisque })
}

export default function CarteAllergiesDuJour({ lignes, jour, estAujourdhui }) {
  return (
    <section className={lignes.length > 0 ? 'carte-alerte pile' : 'carte-alerte carte-alerte-calme pile'}>
      <div>
        <h2>
          <Icone nom={lignes.length > 0 ? 'alerte' : 'coche-ronde'} /> {estAujourdhui ? t('À surveiller aujourd’hui') : t('À surveiller {jour}', { jour: formaterDate(jour) })}
        </h2>
        <p className="aide">{phraseResume(lignes)}</p>
      </div>

      {lignes.length > 0 && (
        <ul className="liste-allergies">
          {lignes.map((ligne) => (
            <li key={ligne.reservation_id} className="carte-ligne ligne-allergie">
              <div>
                <strong>{ligne.nom || t('{convive} sans nom', { convive: t(MOTS.Convive) })}</strong>
                <p className="mention">
                  {ligne.plat}
                  {ligne.alternative ? ` (${t('remplacement')})` : ''} · {formaterCodeRetrait(ligne.code_retrait)}
                </p>
                {ligne.risques.length > 0 && (
                  <span className="badge badge-erreur"><Icone nom="alerte" />{t('Plat à risque, réservé quand même')}</span>
                )}
                {ligne.risques.length === 0 && ligne.conflit_regime && (
                  <span className="badge badge-erreur"><Icone nom="alerte" />{ligne.conflit_regime}</span>
                )}
                {ligne.autre_allergie && (
                  <p className="mention texte-alerte">{t('Autres allergies')} : {ligne.autre_allergie}</p>
                )}
              </div>
              <div className="allergenes allergenes-droite">
                {ligne.regime !== 'aucun' && (
                  <span className={ligne.conflit_regime ? 'pastille pastille-danger' : 'allergene'}>
                    <Icone nom={trouverRegime(ligne.regime).icone} />{t(trouverRegime(ligne.regime).libelle)}
                  </span>
                )}
                {ligne.allergies.map((valeur) => {
                  const allergene = trouverAllergene(valeur)
                  const allergeneARisque = ligne.risques.includes(valeur)
                  return (
                    <span key={valeur} className={allergeneARisque ? 'pastille pastille-danger' : 'allergene'}>
                      <Icone nom={allergene.icone} />{allergene.libelle}
                    </span>
                  )
                })}
              </div>
            </li>
          ))}
        </ul>
      )}

      {lignes.length > 0 && (
        <p className="mention liste-allergies-pied">{t('Vérifie le code, les allergies et le régime avant de servir.')}</p>
      )}
    </section>
  )
}
