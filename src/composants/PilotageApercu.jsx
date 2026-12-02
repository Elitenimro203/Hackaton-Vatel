// Aperçu du Pilotage en Appétit (maquette v2) : 4 chiffres du mois, la semaine réservés / servis, l'alerte allergies du prochain service et les plats les mieux notés.
import { useEffect, useState } from 'react'
import { chargerAllergiesDuJour } from '../lib/allergies'
import { joursPointes } from '../lib/pilotage'
import { formaterMontant, formaterNombre, formaterNomJour, formaterPourcent } from '../lib/formatage'
import GraphiqueService from './GraphiqueService'
import Vide from './Vide'
import { MOTS } from '../lib/etablissement'
import { localeCourante, t } from '../lib/langue'

const JOURS_DE_LA_SEMAINE = 5

// Taux de gaspillage : vert jusqu'à 5 %, safran jusqu'à 15 % (ce que jette une cantine sans réservation), piment au-delà
function classeGaspillage(taux) {
  if (taux == null || taux <= 5) return 'chiffre-v2 chiffre-v2-feuille'
  if (taux <= 15) return 'chiffre-v2 chiffre-v2-safran'
  return 'chiffre-v2 chiffre-v2-piment'
}

function formaterNote(note) {
  return Number(note).toLocaleString(localeCourante(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export default function PilotageApercu({ tableau, onVoirCommandes, onVoirMenus }) {
  const chiffres = tableau.chiffres ?? {}
  const jourSuivant = chiffres.jour_a_preparer
  const [allergies, setAllergies] = useState([])

  useEffect(() => {
    if (!jourSuivant) return undefined
    let actif = true
    chargerAllergiesDuJour(jourSuivant).then((resultat) => {
      if (actif) setAllergies(resultat.lignes)
    })
    return () => {
      actif = false
    }
  }, [jourSuivant])

  const reserves = chiffres.reserves_mois ?? 0
  const servis = chiffres.servis_mois ?? 0
  const semaine = joursPointes(tableau.historique ?? []).slice(-JOURS_DE_LA_SEMAINE)
  const aRisque = allergies.filter((ligne) => ligne.risques.length > 0 || Boolean(ligne.conflit_regime)).length
  const nomJourSuivant = jourSuivant ? formaterNomJour(jourSuivant) : ''

  return (
    <div className="pile pilotage-v2">
      <div className="pilotage-cartes-v2">
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">{t('Recette du mois')}</span>
          <span className="chiffre-v2 chiffre-v2-safran">{formaterMontant(reserves * (chiffres.prix_moyen ?? 0), 'FCFA')}</span>
          <span className="mention">{t('et {montant} de gaspillage évité', { montant: formaterMontant(chiffres.fcfa_evites ?? 0, 'FCFA') })}</span>
        </div>
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">{t('Repas servis')}</span>
          <span className="chiffre-v2">{formaterNombre(servis)}</span>
          <span className="mention">{t('sur {nombre} réservés', { nombre: formaterNombre(reserves) })}</span>
        </div>
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">{t('Gaspillage')}</span>
          <span className={classeGaspillage(chiffres.taux_gaspillage)}>{formaterPourcent(chiffres.taux_gaspillage ?? 0)}</span>
          <span className="mention">{t('{nombre} assiettes non retirées', { nombre: formaterNombre(Math.max(0, reserves - servis)) })}</span>
        </div>
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">{t('À préparer {jour}', { jour: nomJourSuivant })}</span>
          <span className="chiffre-v2">{formaterNombre(chiffres.repas_a_preparer ?? 0)}</span>
          <span className="mention">{t('portions conseillées, marge comprise')}</span>
        </div>
      </div>

      <div className="pilotage-grille-v2">
        <section className="carte pilotage-semaine-v2" aria-labelledby="titre-semaine-v2">
          <h2 id="titre-semaine-v2" className="carte-titre">{t('Cette semaine · réservés et servis')}</h2>
          {semaine.length === 0 ? (
            <Vide
              icone="pilotage"
              titre={t('Pas encore d’historique')}
              texte={t('Le graphique se remplit après les premiers jours de service.')}
              libelleBouton={t('Voir les commandes du jour')}
              onAction={onVoirCommandes}
            />
          ) : (
            <GraphiqueService jours={semaine} />
          )}
        </section>

        <div className="pile pilotage-cote-v2">
          {allergies.length > 0 ? (
            <section className="carte-alerte pilotage-surveiller-v2">
              <span className="surtitre">{t('À surveiller {jour}', { jour: nomJourSuivant })}</span>
              <strong>
                {allergies.length > 1
                  ? t('{nombre} {convives} avec une allergie ou un régime ont réservé.', { nombre: allergies.length, convives: t(MOTS.convives) })
                  : t('1 convive avec une allergie ou un régime a réservé.')}
              </strong>
              <p className="aide">
                {aRisque > 0 ? t('{nombre} avec un plat à risque : prévenez la cuisine.', { nombre: aRisque }) : t('Aucun plat à risque : chacun a un plat compatible.')}
              </p>
              <button type="button" className="btn-lien" onClick={onVoirCommandes}>
                {t('Voir les {nombre} convives', { nombre: allergies.length })} →
              </button>
            </section>
          ) : (
            <section className="carte pilotage-surveiller-v2 pilotage-surveiller-calme">
              <span className="surtitre">{t('À surveiller {jour}', { jour: nomJourSuivant })}</span>
              <strong>{t('Aucune allergie parmi les réservations.')}</strong>
            </section>
          )}

          <section className="carte pilotage-plats-v2" aria-labelledby="titre-plats-v2">
            <h2 id="titre-plats-v2" className="carte-titre">{t('Plats les mieux notés')}</h2>
            {(tableau.favoris ?? []).length === 0 ? (
              <Vide
                icone="etoile"
                titre={t('Pas encore d’avis')}
                texte={t('Les notes des {convives} apparaîtront ici après les premiers repas.', { convives: t(MOTS.convives) })}
                libelleBouton={t('Voir les menus')}
                onAction={onVoirMenus}
              />
            ) : (
              <ul className="pilotage-plats-liste">
                {tableau.favoris.map((favori) => (
                  <li key={favori.plat}>
                    <div className="espace-entre">
                      <span className="nom-plat">{favori.plat}</span>
                      <span className="mention">{t('{note} / 5 · {nombre} avis', { note: formaterNote(favori.note), nombre: formaterNombre(favori.nombre_avis) })}</span>
                    </div>
                    <progress className="jauge jauge-bas" max="5" value={favori.note} aria-label={t('Note sur 5')} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
