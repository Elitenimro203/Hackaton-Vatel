// Réserve en Appétit (maquette v2) : une carte par produit avec sa jauge, et à droite les besoins du prochain service face au stock.
import { formaterQuantite } from '../lib/formatage'
import Icone from './Icone'

const STATUTS = {
  ok: { libelle: 'Assez', classeBadge: 'badge badge-succes', classeJauge: 'jauge', classeStock: 'texte-feuille' },
  bas: { libelle: 'Juste', classeBadge: 'badge badge-attention', classeJauge: 'jauge jauge-bas', classeStock: 'texte-safran' },
  rupture: { libelle: 'À commander', classeBadge: 'badge badge-erreur', classeJauge: 'jauge jauge-rupture', classeStock: 'texte-alerte' },
}

export default function StocksApercu({ besoins, repas, libelleJour, onModifier, onLivraison }) {
  const necessaires = besoins.filter((ligne) => Number(ligne.besoin) > 0)
  const manques = besoins.filter((ligne) => ligne.statut === 'rupture' && Number(ligne.manque) > 0)

  return (
    <div className="pilotage-grille-v2">
      <ul className="stocks-cartes-v2">
        {besoins.map((ligne) => {
          const statut = STATUTS[ligne.statut] ?? STATUTS.ok
          const maximumJauge = Math.max(Number(ligne.seuil) * 3, Number(ligne.quantite), Number(ligne.besoin) || 0, 1)
          return (
            <li key={ligne.ingredient_id} className="carte stocks-carte-v2">
              <button type="button" className="stocks-carte-v2-nom" onClick={() => onModifier(ligne)}>
                <strong>{ligne.nom}</strong>
                <span className={statut.classeBadge}>{statut.libelle}</span>
              </button>
              <span className="chiffre-v2">{formaterQuantite(ligne.quantite, ligne.unite)}</span>
              <progress className={statut.classeJauge} value={ligne.quantite} max={maximumJauge} aria-label={`Réserve de ${ligne.nom}`} />
              <button type="button" className="btn-lien stocks-carte-v2-livraison" onClick={() => onLivraison(ligne)}>
                <Icone nom="plus" /> Livraison
              </button>
            </li>
          )
        })}
      </ul>

      <section className="carte stocks-besoins-v2" aria-labelledby="titre-besoins-v2">
        <h2 id="titre-besoins-v2" className="carte-titre">Besoins {libelleJour}</h2>
        <p className="mention">
          {repas > 0 ? `Calculés d’après les ${repas} réservations et les recettes.` : 'Aucune réservation pour l’instant : seuls les seuils comptent.'}
        </p>
        {necessaires.length > 0 && (
          <table className="stocks-besoins-tableau">
            <thead>
              <tr>
                <th scope="col">Produit</th>
                <th scope="col">Besoin</th>
                <th scope="col">En stock</th>
              </tr>
            </thead>
            <tbody>
              {necessaires.map((ligne) => (
                <tr key={ligne.ingredient_id}>
                  <td>{ligne.nom}</td>
                  <td>{formaterQuantite(ligne.besoin, ligne.unite)}</td>
                  <td className={(STATUTS[ligne.statut] ?? STATUTS.ok).classeStock}>{formaterQuantite(ligne.quantite, ligne.unite)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {manques.length > 0 ? (
          <p className="stocks-besoins-alerte">
            Il manque{' '}
            {manques.map((ligne, position) => (
              <span key={ligne.ingredient_id}>
                {position > 0 && (position === manques.length - 1 ? ' et ' : ', ')}
                <strong>{formaterQuantite(Math.ceil(ligne.manque), ligne.unite)} de {ligne.nom.toLowerCase()}</strong>
              </span>
            ))}{' '}
            pour le service {libelleJour}.
          </p>
        ) : (
          <p className="file-v2-conseil">La réserve couvre le service {libelleJour}.</p>
        )}
      </section>
    </div>
  )
}
