// Bloc admin « La comptabilité du mois » : choix du mois et trois exports CSV (journal, synthèse et encaissements, relevé des employés).
import { useState } from 'react'
import { exporterJournal, exporterReleveEmployes, exporterSynthese, moisEnCours } from '../lib/comptabilite'
import Icone from '../composants/Icone'

const EXPORTS = [
  { id: 'journal', libelle: 'Journal des opérations', fonction: exporterJournal },
  { id: 'synthese', libelle: 'Synthèse du mois', fonction: exporterSynthese },
  { id: 'employes', libelle: 'Repas des employés', fonction: exporterReleveEmployes },
]

export default function AdminComptabilite({ afficherToast }) {
  const [mois, setMois] = useState(moisEnCours)
  const [exportEnCours, setExportEnCours] = useState(null)

  async function exporter(unExport) {
    setExportEnCours(unExport.id)
    const resultat = await unExport.fonction(mois)
    setExportEnCours(null)
    if (resultat.erreur) {
      afficherToast(resultat.erreur, 'erreur')
      return
    }
    afficherToast(`${unExport.libelle} : fichier prêt pour Excel.`)
  }

  return (
    <section className="carte pile" aria-labelledby="titre-comptabilite">
      <h2 id="titre-comptabilite" className="titre-pilotage">La comptabilité du mois.</h2>
      <p className="aide">
        Pour l’intendance : chaque franc encaissé et consommé, les recharges Mobile Money à rapprocher du relevé de l’opérateur,
        et les repas des employés pour l’employeur.
      </p>
      <div className="champ">
        <label htmlFor="mois-comptable">Mois</label>
        <input
          id="mois-comptable"
          type="month"
          value={mois}
          max={moisEnCours()}
          onChange={(e) => setMois(e.target.value || moisEnCours())}
          disabled={exportEnCours !== null}
        />
      </div>
      {EXPORTS.map((unExport) => (
        <button
          key={unExport.id}
          type="button"
          className="btn btn-secondaire"
          onClick={() => exporter(unExport)}
          disabled={exportEnCours !== null}
        >
          <span className="avec-icone">
            <Icone nom="telecharger" />
            {exportEnCours === unExport.id ? 'Préparation…' : unExport.libelle}
          </span>
        </button>
      ))}
    </section>
  )
}
