// Stocks · fournisseurs : une carte par fournisseur (téléphone, jours de passage, produits habituels, dernières livraisons, dépenses du mois).
import { useState } from 'react'
import { depensesDuMois } from '../../lib/stocks'
import { dateDuJour, formaterDate, formaterMontant } from '../../lib/formatage'
import FenetreFournisseur from '../../composants/FenetreFournisseur'
import Vide from '../../composants/Vide'
import Icone from '../../composants/Icone'
import '../../stocks.css'

export default function StocksFournisseurs({ fournisseurs, produits, livraisons, afficherToast, onRetour, onDonneesChangees }) {
  const [fenetre, setFenetre] = useState(null)
  const depenses = depensesDuMois(livraisons, dateDuJour().slice(0, 7))
  const totalMois = [...depenses.values()].reduce((total, montant) => total + montant, 0)

  async function apresEnregistrement() {
    setFenetre(null)
    await onDonneesChangees()
  }

  return (
    <section className="pile stocks-ecran">
      <button type="button" className="lien-retour" onClick={onRetour}>
        <Icone nom="retour" /> Stocks
      </button>
      <div className="stocks-entete">
        <div>
          <span className="surtitre">Stocks · fournisseurs</span>
          <h1 className="admin-titre">Ceux qui vous livrent.</h1>
          <p className="aide">
            {totalMois > 0 ? `${formaterMontant(totalMois, 'FCFA')} de factures ce mois-ci.` : 'Les montants des factures saisis à la livraison s’additionnent ici.'}
          </p>
        </div>
        <div className="stocks-actions">
          <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setFenetre({ fournisseur: null })}>
            <Icone nom="plus" /> Nouveau fournisseur
          </button>
        </div>
      </div>

      {fournisseurs.length === 0 ? (
        <Vide
          icone="stocks"
          titre="Aucun fournisseur pour l’instant"
          texte="Ajoutez ceux qui vous livrent : chaque livraison et chaque commande se rangera chez eux."
          libelleBouton="Ajouter un fournisseur"
          onAction={() => setFenetre({ fournisseur: null })}
        />
      ) : (
        <ul className="stocks-grille">
          {fournisseurs.map((fournisseur) => {
            const habituels = produits.filter((produit) => produit.fournisseur_id === fournisseur.id)
            const siennes = livraisons.filter((livraison) => livraison.fournisseur_id === fournisseur.id)
            return (
              <li key={fournisseur.id} className="carte carte-fournisseur">
                <div className="espace-entre">
                  <h2 className="ingredient-nom">{fournisseur.nom}</h2>
                  <button type="button" className="btn btn-discret btn-petit" onClick={() => setFenetre({ fournisseur })} aria-label={`Modifier ${fournisseur.nom}`}>
                    Modifier
                  </button>
                </div>
                {fournisseur.telephone && (
                  <a className="lien-telephone" href={`tel:${fournisseur.telephone.replace(/\s/g, '')}`}>
                    <Icone nom="telephone" /> {fournisseur.telephone}
                  </a>
                )}
                {fournisseur.passage && <span className="mention"><Icone nom="calendrier" /> {fournisseur.passage}</span>}
                <p className="aide">{habituels.length ? habituels.map((produit) => produit.nom).join(' · ') : 'Aucun produit habituel.'}</p>
                <div className="fournisseur-pied">
                  <span className="mention">
                    {siennes.length ? `Dernière livraison : ${formaterDate(siennes[0].recue_le)}` : 'Pas encore de livraison'}
                  </span>
                  {depenses.get(fournisseur.id) ? (
                    <strong className="texte-safran">{formaterMontant(depenses.get(fournisseur.id), 'FCFA')} ce mois</strong>
                  ) : (
                    <span className="mention">Aucune facture ce mois</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {fenetre && (
        <FenetreFournisseur
          fournisseur={fenetre.fournisseur}
          afficherToast={afficherToast}
          onEnregistre={apresEnregistrement}
          onFermer={() => setFenetre(null)}
        />
      )}
    </section>
  )
}
