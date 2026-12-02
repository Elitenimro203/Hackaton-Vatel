// Stocks · livraison : ce qu'un fournisseur a déposé, une ligne par produit (quantité, prix facultatif), facture facultative ; aperçu du stock après enregistrement.
import { useState } from 'react'
import { enregistrerLivraison, lireQuantite } from '../../lib/stocks'
import { formaterMontant, formaterQuantite } from '../../lib/formatage'
import FenetreFournisseur from '../../composants/FenetreFournisseur'
import FenetreProduit from '../../composants/FenetreProduit'
import Icone from '../../composants/Icone'
import '../../stocks.css'

// Une ligne vide de la livraison
function ligneVide(idProduit = '') {
  return { ingredient_id: idProduit ? String(idProduit) : '', quantite: '', prix: '' }
}

// depart : { fournisseurId, lignes: [{ ingredient_id, quantite }] } pour préremplir depuis le bon de commande
export default function StocksLivraison({ produits, fournisseurs, depart, afficherToast, onRetour, onEnregistre, onDonneesChangees }) {
  const [fournisseurId, setFournisseurId] = useState(depart?.fournisseurId ? String(depart.fournisseurId) : '')
  const [lignes, setLignes] = useState(() =>
    depart?.lignes?.length ? depart.lignes.map((ligne) => ({ ...ligneVide(ligne.ingredient_id), quantite: String(ligne.quantite) })) : [ligneVide()],
  )
  const [montant, setMontant] = useState('')
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [fenetre, setFenetre] = useState(null)

  const produitsParId = new Map(produits.map((produit) => [String(produit.id), produit]))
  const dejaChoisis = new Set(lignes.map((ligne) => ligne.ingredient_id))

  function modifierLigne(position, changements) {
    setLignes((anciennes) => anciennes.map((ligne, autre) => (autre === position ? { ...ligne, ...changements } : ligne)))
  }

  // Choisir un fournisseur propose ses produits habituels qui ne sont pas encore dans la livraison
  function choisirFournisseur(valeur) {
    setFournisseurId(valeur)
    const habituels = produits.filter((produit) => String(produit.fournisseur_id) === valeur && !dejaChoisis.has(String(produit.id)))
    if (habituels.length && lignes.every((ligne) => !ligne.ingredient_id)) {
      setLignes(habituels.map((produit) => ligneVide(produit.id)))
    }
  }

  async function envoyer(evenement) {
    evenement.preventDefault()
    const remplies = lignes.filter((ligne) => ligne.ingredient_id)
    if (remplies.length === 0) {
      setErreur('Ajoutez au moins un produit livré.')
      return
    }
    const preparees = []
    for (const ligne of remplies) {
      const quantite = lireQuantite(ligne.quantite)
      const prix = lireQuantite(ligne.prix)
      if (!(quantite > 0)) {
        setErreur(`Saisissez la quantité reçue de ${produitsParId.get(ligne.ingredient_id)?.nom.toLowerCase()}.`)
        return
      }
      preparees.push({ ingredient_id: Number(ligne.ingredient_id), quantite, prix_unitaire: prix >= 0 ? Math.round(prix) : null })
    }
    const valeurMontant = lireQuantite(montant)

    setErreur(null)
    setEnvoiEnCours(true)
    const { erreur: erreurBase } = await enregistrerLivraison(Number(fournisseurId), preparees, valeurMontant >= 0 ? Math.round(valeurMontant) : null)
    setEnvoiEnCours(false)
    if (erreurBase) {
      setErreur(erreurBase)
      afficherToast(erreurBase, 'erreur')
      return
    }
    afficherToast(`Livraison enregistrée : ${preparees.length} produit${preparees.length > 1 ? 's' : ''} ajouté${preparees.length > 1 ? 's' : ''} au stock.`)
    onEnregistre()
  }

  // Après création d'un produit ou d'un fournisseur depuis cet écran : on recharge les listes et on le sélectionne
  async function apresCreation(type, identifiant) {
    setFenetre(null)
    await onDonneesChangees()
    if (type === 'fournisseur') {
      setFournisseurId(String(identifiant))
    } else {
      const libre = lignes.findIndex((ligne) => !ligne.ingredient_id)
      if (libre >= 0) modifierLigne(libre, { ingredient_id: String(identifiant) })
      else setLignes((anciennes) => [...anciennes, ligneVide(identifiant)])
    }
  }

  const apercu = lignes
    .filter((ligne) => ligne.ingredient_id && lireQuantite(ligne.quantite) > 0)
    .map((ligne) => ({ produit: produitsParId.get(ligne.ingredient_id), quantite: lireQuantite(ligne.quantite) }))
    .filter((ligne) => ligne.produit)

  return (
    <section className="pile stocks-ecran">
      <button type="button" className="lien-retour" onClick={onRetour}>
        <Icone nom="retour" /> Stocks
      </button>
      <div>
        <span className="surtitre">Stocks · livraison</span>
        <h1 className="admin-titre">Ce que le fournisseur a déposé.</h1>
        <p className="aide">Une ligne par produit. Le stock monte dès que vous enregistrez.</p>
      </div>

      <form className="stocks-colonnes" onSubmit={envoyer} noValidate>
        <div className="carte pile">
          <div className="champ">
            <label htmlFor="livraison-fournisseur">Fournisseur</label>
            <select id="livraison-fournisseur" value={fournisseurId} onChange={(evenement) => choisirFournisseur(evenement.target.value)}>
              <option value="">Sans fournisseur</option>
              {fournisseurs.map((fournisseur) => (
                <option key={fournisseur.id} value={fournisseur.id}>{fournisseur.nom}</option>
              ))}
            </select>
            <button type="button" className="btn btn-discret btn-petit" onClick={() => setFenetre({ type: 'fournisseur' })}>
              <Icone nom="plus" /> Nouveau fournisseur
            </button>
          </div>

          <h2 className="sous-titre">Produits livrés</h2>
          {lignes.map((ligne, position) => {
            const produit = produitsParId.get(ligne.ingredient_id)
            return (
              <div key={position} className="ligne-livree">
                <div className="champ ligne-livree-produit">
                  <label htmlFor={`livraison-produit-${position}`}>Produit</label>
                  <select
                    id={`livraison-produit-${position}`}
                    value={ligne.ingredient_id}
                    onChange={(evenement) => modifierLigne(position, { ingredient_id: evenement.target.value })}
                  >
                    <option value="">Choisir…</option>
                    {produits
                      .filter((autre) => String(autre.id) === ligne.ingredient_id || !dejaChoisis.has(String(autre.id)))
                      .map((autre) => (
                        <option key={autre.id} value={autre.id}>{autre.nom}</option>
                      ))}
                  </select>
                </div>
                <div className="champ">
                  <label htmlFor={`livraison-quantite-${position}`}>Quantité{produit ? ` (${produit.unite})` : ''}</label>
                  <input
                    id={`livraison-quantite-${position}`}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={ligne.quantite}
                    onChange={(evenement) => modifierLigne(position, { quantite: evenement.target.value })}
                  />
                </div>
                <div className="champ">
                  <label htmlFor={`livraison-prix-${position}`}>Prix FCFA{produit ? ` / ${produit.unite}` : ''}</label>
                  <input
                    id={`livraison-prix-${position}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder={produit?.prix_unitaire ? String(produit.prix_unitaire) : 'facultatif'}
                    value={ligne.prix}
                    onChange={(evenement) => modifierLigne(position, { prix: evenement.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="btn-icone btn-fermer"
                  aria-label="Retirer cette ligne"
                  disabled={lignes.length === 1}
                  onClick={() => setLignes((anciennes) => anciennes.filter((_, autre) => autre !== position))}
                >
                  <Icone nom="fermer" />
                </button>
              </div>
            )
          })}
          <div className="rangee-boutons">
            <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setLignes((anciennes) => [...anciennes, ligneVide()])} disabled={lignes.length >= produits.length}>
              <Icone nom="plus" /> Ajouter une ligne
            </button>
            <button type="button" className="btn btn-discret btn-petit" onClick={() => setFenetre({ type: 'produit' })}>
              <Icone nom="plus" /> Nouveau produit
            </button>
          </div>

          <div className="champ">
            <label htmlFor="livraison-montant">Montant de la facture en FCFA (facultatif)</label>
            <input id="livraison-montant" type="text" inputMode="numeric" autoComplete="off" value={montant} onChange={(evenement) => setMontant(evenement.target.value)} />
          </div>
          {erreur && <p className="champ-message texte-alerte" role="alert">{erreur}</p>}
          <button type="submit" className="btn" disabled={envoiEnCours}>
            {envoiEnCours ? 'Enregistrement…' : 'Enregistrer la livraison'}
          </button>
        </div>

        <aside className="carte pile" aria-labelledby="titre-apercu">
          <h2 id="titre-apercu" className="sous-titre">Après cette livraison</h2>
          {apercu.length === 0 ? (
            <p className="aide">Saisissez une quantité pour voir la réserve après enregistrement.</p>
          ) : (
            <ul className="liste-livraisons">
              {apercu.map(({ produit, quantite }) => (
                <li key={produit.id} className="ligne-livraison">
                  <strong>{produit.nom}</strong>
                  <span className="mention">
                    {formaterQuantite(produit.quantite, produit.unite)} → <strong className="texte-feuille">{formaterQuantite(Number(produit.quantite) + quantite, produit.unite)}</strong>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {lireQuantite(montant) > 0 && <p className="mention">Facture : {formaterMontant(lireQuantite(montant), 'FCFA')}</p>}
        </aside>
      </form>

      {fenetre?.type === 'fournisseur' && (
        <FenetreFournisseur afficherToast={afficherToast} onEnregistre={(id) => apresCreation('fournisseur', id)} onFermer={() => setFenetre(null)} />
      )}
      {fenetre?.type === 'produit' && (
        <FenetreProduit fournisseurs={fournisseurs} afficherToast={afficherToast} onEnregistre={(id) => apresCreation('produit', id)} onFermer={() => setFenetre(null)} />
      )}
    </section>
  )
}
