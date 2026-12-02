// Produit en réserve sur une seule ligne : nom (touchez pour le seuil et le fournisseur), statut s'il manque, quantité, petite jauge et « + » pour une livraison.
import { formaterQuantite } from '../lib/formatage'
import Icone from './Icone'

const STATUTS = {
  bas: { libelle: 'Stock bas', classeBadge: 'badge badge-attention', classeJauge: 'jauge jauge-bas' },
  rupture: { libelle: 'Manque demain', classeBadge: 'badge badge-erreur', classeJauge: 'jauge jauge-rupture' },
}

export default function LigneIngredient({ ingredient, onModifier, onLivraison }) {
  const statut = STATUTS[ingredient.statut]
  const maximumJauge = Math.max(Number(ingredient.seuil) * 3, Number(ingredient.quantite), Number(ingredient.besoin) || 0, 1)

  return (
    <li className="ligne-ingredient">
      <button type="button" className="ligne-ingredient-nom" onClick={() => onModifier(ingredient)}>
        {ingredient.nom}
        {statut && <span className={statut.classeBadge}>{statut.libelle}</span>}
      </button>
      <span className="ligne-ingredient-quantite">
        {formaterQuantite(ingredient.quantite, ingredient.unite)}
        <progress className={statut ? statut.classeJauge : 'jauge'} value={ingredient.quantite} max={maximumJauge}>
          {formaterQuantite(ingredient.quantite, ingredient.unite)}
        </progress>
      </span>
      <button
        type="button"
        className="btn-icone"
        onClick={() => onLivraison(ingredient)}
        aria-label={`Enregistrer une livraison de ${ingredient.nom}`}
      >
        <Icone nom="plus" />
      </button>
    </li>
  )
}
