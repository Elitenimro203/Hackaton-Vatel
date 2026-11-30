// Barre collée en bas de l'écran, au-dessus des onglets, comme une app de commande : le total à gauche (prix + détail), le seul bouton principal à droite.
export default function BarreCommande({ prix, detail, libelle, desactive, onValider }) {
  return (
    <div className="barre-commande" role="region" aria-label="Récapitulatif de ta réservation">
      <div className="barre-commande-total">
        {prix && <strong className="barre-commande-prix">{prix}</strong>}
        {detail && <span className="barre-commande-detail">{detail}</span>}
      </div>
      <button type="button" className="btn" onClick={onValider} disabled={desactive}>
        {libelle}
      </button>
    </div>
  )
}
