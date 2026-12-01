// Rapport des 4 dernières semaines à remettre à la direction ou au siège (gaspillage évité, couverts, satisfaction), imprimable en PDF.
import { bilanQuatreSemaines, joursPointes, kilosEvites } from '../lib/pilotage'
import { dateDuJour, formaterDateAvecAnnee, formaterNombre, formaterPourcent, formaterPlageSemaine, ajouterJours } from '../lib/formatage'
import { MOTS, NOM_ETABLISSEMENT } from '../lib/etablissement'
import Icone from './Icone'

// Lundi de la semaine d'un jour « AAAA-MM-JJ »
function lundiDe(jourIso) {
  const jourSemaine = new Date(`${jourIso}T12:00:00Z`).getUTCDay()
  return ajouterJours(jourIso, -((jourSemaine + 6) % 7))
}

function semainesDe(jours) {
  const parSemaine = new Map()
  for (const jour of jours) {
    const lundi = lundiDe(jour.jour)
    const semaine = parSemaine.get(lundi) ?? { lundi, reserves: 0, servis: 0 }
    semaine.reserves += jour.reserves || 0
    semaine.servis += jour.servis || 0
    parSemaine.set(lundi, semaine)
  }
  return [...parSemaine.values()].sort((a, b) => a.lundi.localeCompare(b.lundi))
}

export default function RapportImprimable({ tableau }) {
  const jours = joursPointes(tableau?.historique ?? [])
  const prixMoyen = tableau?.chiffres?.prix_moyen ?? 1000
  const bilan = bilanQuatreSemaines(jours, prixMoyen)
  const servis = jours.reduce((somme, jour) => somme + (jour.servis || 0), 0)
  const notes = (tableau?.favoris ?? []).filter((favori) => favori.note)
  const semaines = semainesDe(jours)

  return (
    <section className="carte pile rapport-imprimable" aria-labelledby="titre-rapport-direction">
      <div className="espace-entre">
        <div className="pile-serree">
          <span className="surtitre">{NOM_ETABLISSEMENT}</span>
          <h2 id="titre-rapport-direction" className="titre-pilotage">Le rapport pour la direction.</h2>
          <p className="aide">4 dernières semaines de service, arrêtées au {formaterDateAvecAnnee(dateDuJour())}.</p>
        </div>
      </div>

      {!bilan ? (
        <p className="aide">Pas encore de service pointé sur la période : le rapport se remplira après les premiers repas servis.</p>
      ) : (
        <>
          <div className="rapport-chiffres">
            <div className="chiffre">
              <span className="chiffre-nombre">{formaterNombre(bilan.fcfaEvites)} FCFA</span>
              <span className="chiffre-libelle">de nourriture non gaspillée</span>
            </div>
            <div className="chiffre">
              <span className="chiffre-nombre">{formaterNombre(kilosEvites(bilan.repasEvites))} kg</span>
              <span className="chiffre-libelle">soit {formaterNombre(bilan.repasEvites)} repas évités</span>
            </div>
            <div className="chiffre">
              <span className="chiffre-nombre">{formaterNombre(servis)}</span>
              <span className="chiffre-libelle">repas servis aux {MOTS.convives}</span>
            </div>
            <div className="chiffre">
              <span className="chiffre-nombre">{formaterPourcent(bilan.tauxGaspillage)}</span>
              <span className="chiffre-libelle">de repas réservés non retirés</span>
            </div>
          </div>

          <div className="tableau-defile">
            <table>
              <thead>
                <tr>
                  <th scope="col">Semaine</th>
                  <th scope="col">Réservés</th>
                  <th scope="col">Servis</th>
                </tr>
              </thead>
              <tbody>
                {semaines.map((semaine) => (
                  <tr key={semaine.lundi}>
                    <td>{formaterPlageSemaine(semaine.lundi)}</td>
                    <td>{formaterNombre(semaine.reserves)}</td>
                    <td>{formaterNombre(semaine.servis)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {notes.length > 0 && (
            <p className="aide">
              Plats préférés : {notes.map((favori) => `${favori.plat} (${String(favori.note).replace('.', ',')}/5)`).join(', ')}.
            </p>
          )}
          <p className="mention">
            Méthode : sans réservation, une cuisine prépare environ 15 % de trop ; on retire de ce surplus évité les repas réservés
            mais jamais retirés. Portion moyenne : 350 g.
          </p>
        </>
      )}

      <button type="button" className="btn btn-secondaire rapport-bouton" onClick={() => window.print()} disabled={!bilan}>
        <span className="avec-icone">
          <Icone nom="telecharger" />
          Imprimer ou enregistrer en PDF
        </span>
      </button>
    </section>
  )
}
