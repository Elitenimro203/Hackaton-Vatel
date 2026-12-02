// Bloc admin « Qui paie le repas du personnel ? » : la règle de l'établissement (prix employé, offert, plafonné, participation) et le bilan du mois.
import { useEffect, useState } from 'react'
import { REGLES_REPAS, chargerBilanDroits, chargerRegleRepas, enregistrerRegleRepas } from '../lib/droitsRepas'
import { formaterMontant, formaterNombre } from '../lib/formatage'

// Ce que la règle change au comptoir, en une phrase
function effetDeLaRegle(regle, offerts, part) {
  if (regle === 'offert') return 'Chaque repas d’un employé apparaît « Offert ». Son solde ne bouge pas.'
  if (regle === 'plafonne') return `Les ${offerts || '…'} premiers repas du mois sont offerts. Les suivants se paient au prix employé.`
  if (regle === 'participation') return `L’employé paie ${part ? formaterMontant(Number(part)) : '…'} par repas, jamais plus que le prix employé du plat.`
  return 'L’employé paie le prix employé de chaque plat sur son solde.'
}

export default function AdminReglesRepas({ afficherToast }) {
  const [chargement, setChargement] = useState(true)
  const [indisponible, setIndisponible] = useState(false)
  const [regle, setRegle] = useState('payant')
  const [offerts, setOfferts] = useState('22')
  const [part, setPart] = useState('300')
  const [bilan, setBilan] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)

  useEffect(() => {
    Promise.all([chargerRegleRepas(), chargerBilanDroits()]).then(([resultatRegle, resultatBilan]) => {
      setChargement(false)
      if (resultatRegle.erreur || !resultatRegle.regle) {
        setIndisponible(true)
        return
      }
      setRegle(resultatRegle.regle.regle)
      setOfferts(String(resultatRegle.regle.repas_offerts_mois))
      setPart(String(resultatRegle.regle.part_employe))
      setBilan(resultatBilan.bilan)
    })
  }, [])

  async function enregistrer() {
    setEnvoiEnCours(true)
    const { erreur } = await enregistrerRegleRepas(regle, Number(offerts), Number(part))
    setEnvoiEnCours(false)
    if (erreur) {
      afficherToast(erreur, 'erreur')
      return
    }
    afficherToast('Règle du repas enregistrée : elle s’applique dès la prochaine réservation.')
  }

  return (
    <section className="carte pile" aria-labelledby="titre-regles-repas">
      <h2 id="titre-regles-repas" className="titre-pilotage">Qui paie le repas du personnel ?</h2>
      <p className="aide">Chaque établissement a sa règle. L’appli l’applique à chaque réservation et au comptoir : personne ne calcule à la main.</p>

      {chargement && <div className="chargement" aria-label="Chargement de la règle du repas…" />}

      {!chargement && indisponible && (
        <p className="aide">Les droits repas ne sont pas encore installés sur cette base : collez le script patch_droits_repas.sql dans Supabase.</p>
      )}

      {!chargement && !indisponible && (
        <>
          <div className="regles-repas" role="radiogroup" aria-label="Règle du repas">
            {REGLES_REPAS.map((option) => (
              <button
                key={option.valeur}
                type="button"
                role="radio"
                aria-checked={regle === option.valeur}
                className="regle-repas"
                onClick={() => setRegle(option.valeur)}
              >
                <span className="regle-repas-rond" aria-hidden="true" />
                <span className="regle-repas-texte">
                  <strong>{option.titre}</strong>
                  <span className="mention">{option.texte}</span>
                </span>
              </button>
            ))}
          </div>

          {regle === 'plafonne' && (
            <div className="champ">
              <label htmlFor="repas-offerts">Repas offerts par mois et par employé</label>
              <input id="repas-offerts" type="text" inputMode="numeric" autoComplete="off" value={offerts} onChange={(evenement) => setOfferts(evenement.target.value)} />
            </div>
          )}
          {regle === 'participation' && (
            <div className="champ">
              <label htmlFor="part-employe">Part de l’employé par repas, en FCFA</label>
              <input id="part-employe" type="text" inputMode="numeric" autoComplete="off" value={part} onChange={(evenement) => setPart(evenement.target.value)} />
            </div>
          )}

          <p className="alerte alerte-info">{effetDeLaRegle(regle, offerts, part)}</p>

          <button type="button" className="btn" onClick={enregistrer} disabled={envoiEnCours}>
            {envoiEnCours ? 'Enregistrement…' : 'Enregistrer la règle'}
          </button>

          {bilan && (
            <div className="bilan-droits">
              <div className="chiffre pilotage-chiffre">
                <span className="chiffre-nombre">{formaterNombre(bilan.repas_offerts)}</span>
                <span className="chiffre-libelle">repas offerts ce mois, sur {formaterNombre(bilan.repas_employes)}</span>
              </div>
              <div className="chiffre pilotage-chiffre chiffre-safran">
                <span className="chiffre-nombre">{formaterMontant(bilan.part_hotel, 'FCFA')}</span>
                <span className="chiffre-libelle">à la charge de l’établissement, au prix employé</span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
