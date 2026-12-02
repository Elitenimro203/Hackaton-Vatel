// Fenêtre « Produit » : crée un produit (nom, unité, réserve de départ, seuil, fournisseur) ou modifie le seuil et le fournisseur d'un produit existant.
import { useState } from 'react'
import { creerProduit, lireQuantite, modifierProduit } from '../lib/stocks'
import { formaterQuantite } from '../lib/formatage'
import { useToucheEchap } from '../lib/useToucheEchap'
import Icone from './Icone'
import '../allergies.css'
import '../stocks.css'

const UNITES = ['kg', 'L', 'pièce']

// produit : absent pour une création ; fournisseurs : [{ id, nom }] ; onEnregistre reçoit l'identifiant du produit
export default function FenetreProduit({ produit = null, nomPropose = '', fournisseurs, afficherToast, onEnregistre, onFermer }) {
  const estCreation = !produit
  const [nom, setNom] = useState(nomPropose)
  const [unite, setUnite] = useState('kg')
  const [quantite, setQuantite] = useState('')
  const [seuil, setSeuil] = useState(produit ? String(produit.seuil) : '')
  const [fournisseurId, setFournisseurId] = useState(produit?.fournisseur_id ? String(produit.fournisseur_id) : '')
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  useToucheEchap(onFermer, !envoiEnCours)

  async function envoyer(evenement) {
    evenement.preventDefault()
    const valeurSeuil = lireQuantite(seuil)
    const valeurQuantite = estCreation ? lireQuantite(quantite) : 0
    if (estCreation && nom.trim().length < 2) {
      setErreur('Donnez un nom au produit, par exemple « Gombo frais ».')
      return
    }
    if (!(valeurQuantite >= 0) || !(valeurSeuil >= 0)) {
      setErreur('Saisissez les quantités en chiffres, par exemple 8 ou 2,5.')
      return
    }

    setErreur(null)
    setEnvoiEnCours(true)
    const { erreur: erreurBase, resultat } = estCreation
      ? await creerProduit({ nom: nom.trim(), unite, seuil: valeurSeuil, quantite: valeurQuantite, fournisseurId: Number(fournisseurId) })
      : await modifierProduit({ id: produit.id, seuil: valeurSeuil, fournisseurId: Number(fournisseurId) })
    setEnvoiEnCours(false)

    if (erreurBase) {
      setErreur(erreurBase)
      afficherToast(erreurBase, 'erreur')
      return
    }
    afficherToast(estCreation ? `${nom.trim()} ajouté aux stocks.` : `${produit.nom} modifié.`)
    onEnregistre(estCreation ? resultat.id : produit.id)
  }

  return (
    <div className="voile">
      <form className="fenetre-bas fenetre-centre pile" onSubmit={envoyer} noValidate aria-labelledby="titre-produit" role="dialog" aria-modal="true">
        <div className="espace-entre">
          <span className="surtitre">{estCreation ? 'Nouveau produit' : 'Produit'}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label="Fermer" disabled={envoiEnCours}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id="titre-produit">{estCreation ? 'Un produit, une fois pour toutes.' : produit.nom}</h2>
        {!estCreation && <p className="aide">En réserve : {formaterQuantite(produit.quantite, produit.unite)}. La quantité change par livraison, repas servi ou inventaire.</p>}

        {estCreation && (
          <>
            <div className="champ">
              <label htmlFor="produit-nom">Nom du produit</label>
              <input id="produit-nom" type="text" autoComplete="off" maxLength={60} value={nom} onChange={(evenement) => setNom(evenement.target.value)} autoFocus />
            </div>
            <div className="champ">
              <span className="champ-libelle" id="produit-unite">Unité</span>
              <div className="segment segment-trois" role="group" aria-labelledby="produit-unite">
                {UNITES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    className={unite === option ? 'segment-option actif' : 'segment-option'}
                    aria-pressed={unite === option}
                    onClick={() => setUnite(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="grille-deux">
          {estCreation && (
            <div className="champ">
              <label htmlFor="produit-quantite">En réserve aujourd’hui ({unite})</label>
              <input id="produit-quantite" type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={quantite} onChange={(evenement) => setQuantite(evenement.target.value)} />
            </div>
          )}
          <div className="champ">
            <label htmlFor="produit-seuil">Alerte sous ({estCreation ? unite : produit.unite})</label>
            <input id="produit-seuil" type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={seuil} onChange={(evenement) => setSeuil(evenement.target.value)} />
          </div>
        </div>

        <div className="champ">
          <label htmlFor="produit-fournisseur">Fournisseur habituel</label>
          <select id="produit-fournisseur" value={fournisseurId} onChange={(evenement) => setFournisseurId(evenement.target.value)}>
            <option value="">Aucun pour l’instant</option>
            {fournisseurs.map((fournisseur) => (
              <option key={fournisseur.id} value={fournisseur.id}>{fournisseur.nom}</option>
            ))}
          </select>
        </div>

        {estCreation && (
          <p className="aide">La réserve d’aujourd’hui compte comme premier inventaire. Ensuite le stock bouge seul : il monte à chaque livraison et baisse à chaque repas servi.</p>
        )}
        {erreur && <p className="champ-message texte-alerte" role="alert">{erreur}</p>}

        <button type="submit" className="btn" disabled={envoiEnCours}>
          {envoiEnCours ? 'Enregistrement…' : estCreation ? 'Créer le produit' : 'Enregistrer'}
        </button>
        <button type="button" className="btn btn-discret" onClick={onFermer} disabled={envoiEnCours}>
          Annuler
        </button>
      </form>
    </div>
  )
}
