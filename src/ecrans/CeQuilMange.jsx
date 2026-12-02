// Onglet Ce qu'il mange du parent : repas de l'enfant choisi groupés par semaine, du plus récent au plus ancien ; les annulés sont repliés (en Appétit : 3 chiffres de la semaine, les semaines passées à la demande).
import { useCallback, useEffect, useState } from 'react'
import { chargerEnfants, prenomDe } from '../lib/enfants'
import { chargerRepasEnfant, statutAffiche } from '../lib/reservations'
import { ajouterJours, dateDuJour, formaterDate, formaterMontant, formaterPlageSemaine, numeroJourSemaine } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import Vide from '../composants/Vide'
import Icone from '../composants/Icone'
import '../reservation.css'
import '../recharge.css'
import '../parent.css'
import { t } from '../lib/langue'
import { THEME } from '../lib/etablissement'

// Appétit (maquette v2) : « Sa semaine, assiette par assiette. », 3 chiffres et le plat écarté dit en clair
const SEMAINE_V2 = THEME === 'appetit'

function LigneRepas({ repas }) {
  const statut = statutAffiche(repas)
  return (
    <li className="carte repas-enfant">
      <div className="vignette-plat">
        {repas.menus.photo_url ? (
          <img src={repas.menus.photo_url} alt={repas.menus.plat} loading="lazy" />
        ) : (
          <Icone nom="a-table" className="vignette-plat-icone" />
        )}
      </div>
      <div className="repas-enfant-texte">
        <p className="nom-plat nom-plat-ligne">{repas.menus.plat}</p>
        <p className="mention">
          {formaterDate(repas.menus.jour)}
          {repas.alternative ? t(' · plat de remplacement') : ''}
        </p>
      </div>
      <span className={statut.classe}>{statut.libelle}</span>
      {SEMAINE_V2 && repas.alternative && repas.menus.plat_ecarte && (
        <p className="note-ecarte">
          <Icone nom="bouclier" />
          {t('{plat} écarté : remplacé à cause de son allergie', { plat: repas.menus.plat_ecarte })}
        </p>
      )}
    </li>
  )
}

// Lundi de la semaine d'un jour (un repas du samedi reste dans sa semaine, pas dans la suivante)
function lundiDe(jourIso) {
  const numero = numeroJourSemaine(jourIso)
  return ajouterJours(jourIso, numero === 0 ? -6 : 1 - numero)
}

// Repas regroupés par semaine (lundi), dans l'ordre déjà trié du plus récent au plus ancien
function grouperParSemaine(repas) {
  const groupes = []
  for (const ligne of repas) {
    const lundi = lundiDe(ligne.menus.jour)
    const dernier = groupes[groupes.length - 1]
    if (dernier && dernier.lundi === lundi) dernier.repas.push(ligne)
    else groupes.push({ lundi, repas: [ligne] })
  }
  return groupes
}

export default function CeQuilMange({ onVoirEnfants }) {
  // Les enfants déjà chargés par « Mes enfants » s'affichent tout de suite
  const [enfants, setEnfants] = useState(() => lireMemoire('mes-enfants')?.enfants ?? [])
  const [idChoisi, setIdChoisi] = useState(null)
  const [repas, setRepas] = useState([])
  const [chargementEnfants, setChargementEnfants] = useState(() => !lireMemoire('mes-enfants'))
  const [chargementRepas, setChargementRepas] = useState(true)
  const [erreur, setErreur] = useState(null)
  const [voirAnnules, setVoirAnnules] = useState(false)
  const [voirPassees, setVoirPassees] = useState(false)

  const enfant = enfants.find((candidat) => candidat.id === idChoisi) || enfants[0]
  const idEnfant = enfant ? enfant.id : null

  const chargerLesEnfants = useCallback(async () => {
    const resultat = await chargerEnfants()
    setEnfants(resultat.enfants)
    setErreur(resultat.erreur)
    setChargementEnfants(false)
  }, [])

  const chargerLesRepas = useCallback(async () => {
    if (!idEnfant) return
    const resultat = await chargerRepasEnfant(idEnfant)
    if (!resultat.erreur) ecrireMemoire(`repas-enfant:${idEnfant}`, resultat.repas)
    setRepas(resultat.repas)
    setErreur(resultat.erreur)
    setChargementRepas(false)
  }, [idEnfant])

  useEffect(() => {
    chargerLesEnfants()
  }, [chargerLesEnfants])

  useEffect(() => {
    const enMemoire = idEnfant ? lireMemoire(`repas-enfant:${idEnfant}`) : null
    if (enMemoire) setRepas(enMemoire)
    setChargementRepas(!enMemoire)
    chargerLesRepas()
  }, [chargerLesRepas, idEnfant])

  // Un repas réservé ou servi à la cantine apparaît aussitôt
  useTempsReel(idEnfant ? 'reservations' : null, chargerLesRepas, idEnfant ? `eleve_id=eq.${idEnfant}` : null)

  const nombreServis = repas.filter((ligne) => ligne.statut === 'servie').length
  const nombreReserves = repas.filter((ligne) => ligne.statut === 'reservee' && ligne.menus.jour >= dateDuJour()).length
  const chargement = chargementEnfants || (enfant && chargementRepas)
  const nombreAnnules = repas.filter((ligne) => ligne.statut === 'annulee').length
  const repasAffiches = voirAnnules ? repas : repas.filter((ligne) => ligne.statut !== 'annulee')
  const lundiCourant = lundiDe(dateDuJour())
  const semaines = grouperParSemaine(repasAffiches)
  // Les 3 chiffres de la semaine en cours (repas annulés exclus)
  const repasSemaine = repas.filter((ligne) => ligne.statut !== 'annulee' && lundiDe(ligne.menus.jour) === lundiCourant)
  const prisSemaine = repasSemaine.filter((ligne) => ligne.statut === 'servie').length
  const depenseSemaine = repasSemaine.reduce((total, ligne) => total + (Number(ligne.montant) || 0), 0)
  const ecartesSemaine = repasSemaine.filter((ligne) => ligne.alternative).length
  const semainesAffichees = SEMAINE_V2 && !voirPassees ? semaines.filter((groupe) => groupe.lundi >= lundiCourant) : semaines
  const semainesPassees = semaines.length - semaines.filter((groupe) => groupe.lundi >= lundiCourant).length

  return (
    <section className="pile ce-quil-mange">
      {SEMAINE_V2 ? (
        <>
          <div className="espace-entre">
            <span className="surtitre">{t('Ce qu’il mange')}</span>
            {enfants.length > 1 && (
              <select
                className="choix-enfant-v2"
                value={idEnfant ?? ''}
                onChange={(evenement) => setIdChoisi(evenement.target.value)}
                aria-label={t('Quel enfant ?')}
              >
                {enfants.map((candidat) => (
                  <option key={candidat.id} value={candidat.id}>{prenomDe(candidat)}</option>
                ))}
              </select>
            )}
            {enfants.length === 1 && enfant && <span className="badge badge-neutre">{prenomDe(enfant)}</span>}
          </div>
          <h1>{t('Sa semaine, assiette par assiette.')}</h1>
        </>
      ) : (
        <>
          <h1>{t('Ce qu’il mange')}</h1>
          <p className="aide">
            {enfant ? t('Les repas de {prenom}, semaine par semaine.', { prenom: prenomDe(enfant) }) : t('Les repas réservés et servis à vos enfants.')}
          </p>
        </>
      )}

      {!SEMAINE_V2 && enfants.length > 1 && (
        <fieldset className="groupe-choix">
          <legend className="libelle-groupe">{t('Quel enfant ?')}</legend>
          <div className="tuiles-3">
            {enfants.map((candidat) => (
              <label key={candidat.id} className="tuile-paiement">
                <input
                  type="radio"
                  name="enfant-repas"
                  value={candidat.id}
                  checked={candidat.id === idEnfant}
                  onChange={() => setIdChoisi(candidat.id)}
                />
                {prenomDe(candidat)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {chargement && (
        <div className="chargement" aria-label={t('Chargement des repas…')}>
          <div className="squelette" />
          <div className="squelette squelette-ligne" />
        </div>
      )}

      {!chargement && erreur && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Impossible de charger les repas')}</strong>
            <p>{erreur}</p>
          </div>
        </div>
      )}

      {!chargement && !erreur && !enfant && (
        <Vide
          icone="enfants"
          titre={t('Aucun enfant lié pour l’instant')}
          texte={t('Liez le compte élève de votre enfant pour suivre ce qu’il mange.')}
          libelleBouton={t('Lier mon enfant')}
          onAction={onVoirEnfants}
        />
      )}

      {!chargement && !erreur && enfant && repas.length === 0 && (
        <Vide
          icone="a-table"
          titre={t('Aucun repas pour l’instant')}
          texte={t('Dès que {prenom} réservera un plat, il apparaîtra ici avec sa date.', { prenom: prenomDe(enfant) })}
        />
      )}

      {!chargement && !erreur && enfant && repas.length > 0 && (
        <>
          {SEMAINE_V2 ? (
            <div className="semaine-chiffres-v2">
              <div className="carte">
                <span className="chiffre-v2">{prisSemaine}/{repasSemaine.length}</span>
                <span className="mention">{t('repas pris')}</span>
              </div>
              <div className="carte">
                <span className="chiffre-v2">{formaterMontant(depenseSemaine)}</span>
                <span className="mention">{t('dépensés')}</span>
              </div>
              <div className="carte">
                <span className={ecartesSemaine === 0 ? 'chiffre-v2 chiffre-v2-feuille' : 'chiffre-v2 chiffre-v2-safran'}>{ecartesSemaine}</span>
                <span className="mention">{t(ecartesSemaine > 1 ? 'plats écartés' : 'plat écarté')}</span>
              </div>
            </div>
          ) : (
          <div className="espace-entre">
            <span className="badge badge-succes"><Icone nom="a-table" />{t(nombreServis > 1 ? '{nombre} servis' : '{nombre} servi', { nombre: nombreServis })}</span>
            <span className="badge badge-attention"><Icone nom="ticket" />{t('{nombre} à venir', { nombre: nombreReserves })}</span>
          </div>
          )}
          {semainesAffichees.map((groupe) => (
            <section key={groupe.lundi} className="pile-serree groupe-semaine" aria-label={t('Semaine du {semaine}', { semaine: formaterPlageSemaine(groupe.lundi) })}>
              <h2 className="titre-semaine">
                {groupe.lundi === lundiCourant ? t('Cette semaine') : groupe.lundi > lundiCourant ? t('Semaine prochaine') : formaterPlageSemaine(groupe.lundi)}
              </h2>
              <ul className="liste">
                {groupe.repas.map((ligne) => (
                  <LigneRepas key={ligne.id} repas={ligne} />
                ))}
              </ul>
            </section>
          ))}
          {SEMAINE_V2 && semainesPassees > 0 && (
            <button type="button" className="btn-lien lien-semaines-passees" onClick={() => setVoirPassees((valeur) => !valeur)}>
              {voirPassees ? t('Masquer les semaines passées') : t('Voir les semaines passées')} →
            </button>
          )}
          {nombreAnnules > 0 && (!SEMAINE_V2 || voirPassees) && (
            <button type="button" className="btn btn-discret btn-petit lien-annules" onClick={() => setVoirAnnules((valeur) => !valeur)}>
              {voirAnnules ? t('Masquer les repas annulés') : t(nombreAnnules > 1 ? 'Voir {nombre} repas annulés' : 'Voir {nombre} repas annulé', { nombre: nombreAnnules })}
            </button>
          )}
        </>
      )}
    </section>
  )
}
