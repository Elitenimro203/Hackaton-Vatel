// Onglet Pilotage de l'admin (maquette 15) en trois vues : tableau de bord en temps réel (gaspillage évité, prévision, favoris), comptes (crédit, inscriptions) et rapports (rapport pour la direction, rapport du mois, comptabilité).
import { useCallback, useEffect, useState } from 'react'
import { bilanQuatreSemaines, chargerTableauDeBord, joursPointes, kilosEvites, POIDS_PORTION_KG } from '../lib/pilotage'
import { exporterRapportDuMois } from '../lib/rapport'
import {
  dateDuJour,
  formaterDateCourte,
  formaterHeure,
  formaterMois,
  formaterMoisPrecedent,
  formaterMontant,
  formaterNombre,
  formaterNomJour,
  formaterPourcent,
} from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import GraphiqueService from '../composants/GraphiqueService'
import PrevisionSemaine from '../composants/PrevisionSemaine'
import FavorisCantine from '../composants/FavorisCantine'
import Vide from '../composants/Vide'
import BlocReplie from '../composants/BlocReplie'
import AdminSoldes from './AdminSoldes'
import AdminInscriptions from './AdminInscriptions'
import AdminComptabilite from './AdminComptabilite'
import AdminReglesRepas from './AdminReglesRepas'
import Icone from '../composants/Icone'
import { t } from '../lib/langue'
import '../pilotage.css'
import { MOTS, RESTAURANT_PERSONNEL, THEME } from '../lib/etablissement'
import PilotageApercu from '../composants/PilotageApercu'
import RapportImprimable from '../composants/RapportImprimable'

// Dernières données affichées, réaffichées tout de suite au retour sur l'onglet
const CLE_MEMOIRE = 'admin-pilotage'

// Ligne verte (pertes en baisse) ou piment (pertes en hausse) sous le montant
function LigneEvolution({ evolution, aujourdhui }) {
  if (evolution === null || evolution === undefined) return null
  const enBaisse = evolution <= 0
  const mois = formaterMoisPrecedent(aujourdhui)
  // Au-delà de ±300 %, un pourcentage n'a plus de sens (mois précédent presque vide) : on le dit en mots
  if (Math.abs(evolution) > 300) {
    return (
      <p className={enBaisse ? 'evolution' : 'evolution evolution-hausse'}>
        {enBaisse ? t('Pertes en forte baisse par rapport à {mois}', { mois }) : t('Pertes en forte hausse par rapport à {mois}', { mois })}
      </p>
    )
  }
  const valeur = `${enBaisse ? '−' : '+'}${formaterPourcent(Math.abs(evolution))}`
  return (
    <p className={enBaisse ? 'evolution' : 'evolution evolution-hausse'}>
      {t('{valeur} de pertes par rapport à {mois}', { valeur, mois })}
    </p>
  )
}

// Trois vues pour ne pas tout empiler : le tableau de bord d'abord, la gestion à part
const VUES = [
  { id: 'tableau', libelle: 'Aperçu', titre: 'Du goût. Moins de pertes.', aide: `Chaque réservation compte. Voici l’impact ${RESTAURANT_PERSONNEL ? 'du restaurant' : 'de la cantine'} ce mois-ci.` },
  { id: 'comptes', libelle: 'Comptes', titre: 'Les comptes, en main.', aide: 'Choisissez qui peut s’inscrire et qui paie le repas du personnel. Les parents rechargent eux-mêmes ; ici, seulement les espèces et les corrections.' },
  { id: 'chiffres', libelle: 'Rapports', titre: 'Les chiffres du mois.', aide: 'Le rapport pour la direction, en PDF ; le détail et la comptabilité, prêts pour Excel.' },
]

// Appétit (maquette v2) : « Le mois, d'un coup d'œil. », 4 chiffres en cartes et le rapport à exporter dès l'en-tête
const APERCU_V2 = THEME === 'appetit'

export default function AdminPilotage({ afficherToast, onVoirCommandes, onVoirMenus }) {
  const aujourdhui = dateDuJour()
  const [vue, setVue] = useState('tableau')
  const vueActive = VUES.find((option) => option.id === vue)
  const [tableau, setTableau] = useState(() => lireMemoire(CLE_MEMOIRE) ?? null)
  const [chargement, setChargement] = useState(() => !lireMemoire(CLE_MEMOIRE))
  const [miseAJour, setMiseAJour] = useState(null)
  const [exportEnCours, setExportEnCours] = useState(false)

  const charger = useCallback(async () => {
    const resultat = await chargerTableauDeBord()
    if (!resultat.erreur) ecrireMemoire(CLE_MEMOIRE, resultat)
    setTableau(resultat)
    setMiseAJour(new Date())
    setChargement(false)
  }, [])

  useEffect(() => {
    charger()
  }, [charger])

  // Une réservation, un repas servi ou un avis arrive : les chiffres se recalculent seuls
  useTempsReel('reservations', charger)
  useTempsReel('avis', charger)

  async function reessayer() {
    setChargement(true)
    await charger()
  }

  async function exporterRapport() {
    setExportEnCours(true)
    const resultat = await exporterRapportDuMois()
    setExportEnCours(false)
    if (resultat.erreur) afficherToast(resultat.erreur, 'erreur')
    else afficherToast(`Rapport téléchargé : ${resultat.nombreJours} jours de service, à ouvrir dans Excel.`)
  }

  const chiffres = tableau?.chiffres
  // Début de mois sans aucun jour de service : on montre les 4 dernières semaines plutôt qu'un « 0 FCFA » seul
  const bilanRecent = !chiffres?.reserves_mois ? bilanQuatreSemaines(tableau?.historique ?? [], chiffres?.prix_moyen ?? 1000) : null
  const joursDuGraphique = joursPointes(tableau?.historique ?? [])
  const joursNonPointes = chiffres?.jours_non_pointes ?? []

  return (
    <section className="pile pilotage">
      {APERCU_V2 && vue === 'tableau' ? (
        <header className="pilotage-entete-v2">
          <div>
            <span className="surtitre">
              {formaterMois(aujourdhui)} {aujourdhui.slice(0, 4)} · {t(RESTAURANT_PERSONNEL ? 'tout le restaurant' : 'toute la cantine')}
            </span>
            <h1 className="admin-titre">{t('Le mois, d’un coup d’œil.')}</h1>
            <p className="aide">{t('Recette, repas servis et gaspillage : tout se met à jour à chaque passage au comptoir.')}</p>
          </div>
          <button type="button" className="btn" onClick={exporterRapport} disabled={exportEnCours}>
            {exportEnCours ? t('Préparation…') : t('Exporter le rapport du mois')}
          </button>
        </header>
      ) : (
      <div>
        <h1 className="admin-titre">{t(vueActive.titre)}</h1>
        <p className="aide">{t(vueActive.aide)}</p>
        {vue === 'tableau' && miseAJour && (
          <p className="mention en-direct">
            <span className="point point-feuille" aria-hidden="true" /> {t('En direct · mis à jour à {heure}', { heure: formaterHeure(miseAJour) })}
          </p>
        )}
      </div>
      )}

      <div className="segment segment-vues" role="tablist" aria-label={t('Vues du pilotage')}>
        {VUES.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={option.id === vue}
            className={option.id === vue ? 'segment-option actif' : 'segment-option'}
            onClick={() => setVue(option.id)}
          >
            {t(option.libelle)}
          </button>
        ))}
      </div>

      {vue === 'tableau' && chargement && (
        <div className="chargement" aria-label={t('Chargement du tableau de bord…')}>
          <div className="squelette squelette-photo" />
          <div className="squelette squelette-ligne" />
          <div className="squelette" />
        </div>
      )}

      {vue === 'tableau' && !chargement && tableau?.erreur && (
        <div className="pile">
          <div className="alerte alerte-erreur" role="alert">
            <Icone nom="alerte" />
            <div>
              <strong>{t('Impossible de charger le tableau de bord')}</strong>
              <p>{tableau.erreur} Vérifiez que supabase/patch_tableau_de_bord.sql a bien été lancé.</p>
            </div>
          </div>
          <button type="button" className="btn btn-secondaire" onClick={reessayer}>
            {t('Réessayer')}
          </button>
        </div>
      )}

      {APERCU_V2 && vue === 'tableau' && !chargement && !tableau?.erreur && (
        <>
          <PilotageApercu tableau={tableau} onVoirCommandes={onVoirCommandes} onVoirMenus={onVoirMenus} />
          <PrevisionSemaine jours={tableau.prevision} />
        </>
      )}

      {!APERCU_V2 && vue === 'tableau' && !chargement && !tableau?.erreur && (
        <>
          <section className="pile" aria-label={t('Les chiffres du mois')}>
            <div className="pilotage-chiffres">
              {bilanRecent && bilanRecent.repasEvites === 0 ? (
                // 4 dernières semaines au-dessus des 15 % : le même message franc que le mois en cours, sur la période récente
                <div className="carte-vedette pilotage-vedette pilotage-vedette-alerte">
                  <span className="surtitre">{t('À corriger · 4 dernières semaines')}</span>
                  <span className="chiffre-vedette">
                    {formaterNombre(bilanRecent.nonRetires)}
                    <small>{t('repas')}</small>
                  </span>
                  <p className="vedette-repas">
                    {t('réservés mais jamais retirés : {taux}, plus que les {surplus} % qu’une cantine sans réservation jette déjà.', { taux: formaterPourcent(bilanRecent.tauxGaspillage), surplus: chiffres?.surplus_sans_resa ?? 15 })}
                  </p>
                  <p className="mention">{t('Nouveau mois : le compteur de {mois} démarre après le premier jour de service.', { mois: formaterMois(aujourdhui) })}</p>
                </div>
              ) : bilanRecent ? (
                <div className="carte-vedette pilotage-vedette">
                  <span className="surtitre">{t('Gaspillage évité · 4 dernières semaines')}</span>
                  <span className="chiffre-vedette">
                    {formaterNombre(bilanRecent.fcfaEvites)}
                    <small>FCFA</small>
                  </span>
                  <p className="vedette-repas">
                    {t('soit {repas} repas et {kilos} kg qui ne finissent pas à la poubelle', { repas: formaterNombre(bilanRecent.repasEvites), kilos: formaterNombre(kilosEvites(bilanRecent.repasEvites)) })}
                  </p>
                  <p className="mention">{t('Nouveau mois : le compteur de {mois} démarre après le premier jour de service.', { mois: formaterMois(aujourdhui) })}</p>
                </div>
              ) : (chiffres?.fcfa_evites ?? 0) > 0 || !chiffres?.reserves_mois ? (
                <div className="carte-vedette pilotage-vedette">
                  <span className="surtitre">{t('Gaspillage évité ce mois')}</span>
                  <span className="chiffre-vedette">
                    {formaterNombre(chiffres?.fcfa_evites ?? 0)}
                    <small>FCFA</small>
                  </span>
                  <p className="vedette-repas">
                    {t('soit {repas} repas et {kilos} kg qui ne finissent pas à la poubelle', { repas: formaterNombre(chiffres?.repas_evites ?? 0), kilos: formaterNombre(kilosEvites(chiffres?.repas_evites)) })}
                  </p>
                  <LigneEvolution evolution={chiffres?.evolution_pertes} aujourdhui={aujourdhui} />
                </div>
              ) : (
                // Plus de non-venus que la marge d'une cantine classique : on le dit franchement, avec quoi faire
                <div className="carte-vedette pilotage-vedette pilotage-vedette-alerte">
                  <span className="surtitre">{t('À corriger ce mois')}</span>
                  <span className="chiffre-vedette">
                    {formaterNombre(chiffres.reserves_mois - chiffres.servis_mois)}
                    <small>{t('repas')}</small>
                  </span>
                  <p className="vedette-repas">
                    {t('réservés mais jamais retirés ce mois : {taux}, plus que les {surplus} % qu’une cantine sans réservation jette déjà.', { taux: formaterPourcent(chiffres.taux_gaspillage), surplus: chiffres.surplus_sans_resa ?? 15 })}
                  </p>
                  <LigneEvolution evolution={chiffres.evolution_pertes} aujourdhui={aujourdhui} />
                  <p className="mention">{t('Piste : rappelez aux {convives} le bouton « Je ne viendrai pas ».', { convives: t(MOTS.convives) })}</p>
                </div>
              )}

              <div className="chiffre pilotage-chiffre chiffre-safran">
                <span className="chiffre-nombre">{formaterNombre(chiffres?.repas_a_preparer ?? 0)}</span>
                <span className="chiffre-libelle">
                  {t('repas à préparer')} {chiffres?.jour_a_preparer ? formaterNomJour(chiffres.jour_a_preparer) : ''}
                </span>
              </div>

              <div className="chiffre pilotage-chiffre">
                <span className="chiffre-nombre">{formaterPourcent(chiffres?.taux_gaspillage ?? bilanRecent?.tauxGaspillage)}</span>
                <span className="chiffre-libelle">{t('taux de gaspillage')}{chiffres?.taux_gaspillage == null && bilanRecent ? ` (${t('4 semaines')})` : ''}</span>
              </div>
            </div>

            {joursNonPointes.length > 0 && (
              // Un service où le comptoir n'a rien enregistré : on le sort des chiffres au lieu de le compter comme perdu
              <div className="alerte alerte-info service-non-pointe" role="status">
                <Icone nom="service" />
                <div>
                  <strong>
                    {joursNonPointes.length === 1 ? t('1 service non pointé au comptoir') : t('{nombre} services non pointés au comptoir', { nombre: joursNonPointes.length })}
                  </strong>
                  <p>
                    {t('{jours} : aucun ticket scanné. Ces jours sont sortis des chiffres pour ne pas compter de faux gaspillage.', { jours: joursNonPointes.map(formaterDateCourte).join(', ') })}
                  </p>
                  <button type="button" className="btn-lien" onClick={onVoirCommandes}>{t('Ouvrir le service du jour')}</button>
                </div>
              </div>
            )}

            <div className="pilotage-milieu">
              <section className="carte pilotage-carte" aria-labelledby="titre-graphique">
                <h2 id="titre-graphique" className="titre-pilotage">{t('Réservés, puis savourés.')}</h2>
                {joursDuGraphique.length === 0 ? (
                  <Vide
                    icone="pilotage"
                    titre={t('Pas encore d’historique')}
                    texte={t('Le graphique se remplit après les premiers jours de service.')}
                    libelleBouton={t('Voir les commandes du jour')}
                    onAction={onVoirCommandes}
                  />
                ) : (
                  <GraphiqueService jours={joursDuGraphique} />
                )}
              </section>

              <PrevisionSemaine jours={tableau.prevision} />
            </div>
          </section>

          <FavorisCantine favoris={tableau.favoris} onVoirMenus={onVoirMenus} />

          <BlocReplie carte titre={t('Comment lire ces chiffres')} resume={t('Hypothèses et méthode de calcul')}>
            <p className="aide">
              {t('Gaspillage évité : une cantine sans réservation prépare {surplus} % de trop. Prix moyen d’un repas : {prix}.', { surplus: chiffres?.surplus_sans_resa ?? 15, prix: formaterMontant(chiffres?.prix_moyen ?? 1000, 'FCFA') })}
            </p>
            <p className="aide">
              {t('Kilos : {grammes} g par portion en moyenne (riz, sauce et accompagnement).', { grammes: formaterNombre(POIDS_PORTION_KG * 1000) })}
            </p>
            <p className="aide">
              {t('Taux de gaspillage : repas réservés mais pas servis, ce mois-ci, sur les seuls jours pointés au comptoir (au moins un ticket scanné). Un jour sans aucun ticket scanné est signalé à part : ce n’est pas du gaspillage, c’est un service non enregistré.')}
            </p>
            <p className="aide">
              {t('Graphique : les 4 dernières semaines, un jour par paire de barres. L’écart, ce sont les repas réservés mais pas venus.')}
            </p>
            <p className="aide">
              {t('Semaine prochaine : le plus grand entre les réservations déjà faites et la moyenne des 4 derniers mêmes jours, plus 5 % de marge pour ne jamais manquer.')}
            </p>
          </BlocReplie>
        </>
      )}

      {vue === 'chiffres' && (
        <>
          <section className="carte pile" aria-labelledby="titre-rapport">
            <h2 id="titre-rapport" className="titre-pilotage">Le rapport du mois.</h2>
            <p className="aide">
              Jour par jour : plat, réservés, servis, non venus, recettes en FCFA et note des {MOTS.convives}. Un fichier prêt pour Excel.
            </p>
            <button type="button" className="btn btn-secondaire" onClick={exporterRapport} disabled={exportEnCours}>
              <span className="avec-icone">
                <Icone nom="telecharger" />
                {exportEnCours ? 'Préparation…' : 'Exporter le rapport du mois'}
              </span>
            </button>
          </section>
          <RapportImprimable tableau={tableau} />
          <AdminComptabilite afficherToast={afficherToast} />
        </>
      )}

      {vue === 'comptes' && (
        <>
          {/* Le quotidien d'abord (qui peut s'inscrire), le crédit exceptionnel ensuite */}
          <AdminInscriptions afficherToast={afficherToast} />
          <AdminReglesRepas afficherToast={afficherToast} />
          <AdminSoldes afficherToast={afficherToast} />
        </>
      )}
    </section>
  )
}
