// Barre collée en bas de l'écran, au-dessus des onglets : le récapitulatif (prix, reste du solde) et le seul bouton principal, toujours visible.
export default function BarreCommande({ detail, libelle, desactive, onValider }) {
  return (
    <div className="barre-commande" role="region" aria-label="Récapitulatif de ta réservation">
      {detail && <p className="barre-commande-detail">{detail}</p>}
      <button type="button" className="btn" onClick={onValider} disabled={desactive}>
        {libelle}
      </button>
    </div>
  )
}
