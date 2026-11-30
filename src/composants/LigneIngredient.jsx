// Ingrédient bien en stock, sur une seule ligne : nom, quantité, petite jauge et bouton « + » pour noter une livraison.
import { formaterQuantite } from '../lib/formatage'
import Icone from './Icone'

export default function LigneIngredient({ ingredient, onLivraison }) {
  const maximumJauge = Math.max(Number(ingredient.seuil) * 3, Number(ingredient.quantite), 1)

  return (
    <li className="ligne-ingredient">
      <span className="ligne-ingredient-nom">{ingredient.nom}</span>
      <span className="ligne-ingredient-quantite">
        {formaterQuantite(ingredient.quantite, ingredient.unite)}
        <progress className="jauge" value={ingredient.quantite} max={maximumJauge}>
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
