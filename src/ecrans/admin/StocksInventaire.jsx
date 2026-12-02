// Stocks · inventaire de contrôle : on compte la réserve, l'appli montre l'écart avec ce qu'elle attendait et demande un motif ; écart chiffré en FCFA, inventaires précédents.
import { useEffect, useState } from 'react'
import { chargerInventaires, enregistrerInventaire, lireQuantite, MOTIFS_ECART } from '../../lib/stocks'
import { formaterDate, formaterMontant, formaterQuantite } from '../../lib/formatage'
import Icone from '../../composants/Icone'
import '../../stocks.css'

export default function StocksInventaire({ produits, afficherToast, onRetour, onEnregistre }) {
  // Saisie par produit : { compte, motif } ; le compté part de la quantité attendue
  const [saisies, setSaisies] = useState(() =>
    Object.fromEntries(produits.map((produit) => [produit.id, { compte: String(Number(produit.quantite)).replace('.', ','), motif: '' }])),
  )
  const [inventaires, setInventaires] = useState([])
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)

  useEffect(() => {
    chargerInventaires().then((resultat) => setInventaires(resultat.inventaires))
  }, [])

  function modifier(idProduit, changements) {
    setSaisies((anciennes) => ({ ...anciennes, [idProduit]: { ...anciennes[idProduit], ...changements } }))
  }

  // Écart de chaque produit (compté − attendu) et sa valeur au dernier prix connu
  const lignes = produits.map((produit) => {
    const compte = lireQuantite(saisies[produit.id]?.compte)
    const ecart = compte >= 0 ? Math.round((compte - Number(produit.quantite)) * 1000) / 1000 : 0
    return { produit, compte, ecart, valeur: ecart * (produit.prix_unitaire || 0) }
  })
  const avecEcart = lignes.filter((ligne) => ligne.ecart !== 0)
  const valeurTotale = avecEcart.reduce((total, ligne) => total + ligne.valeur, 0)

  async function envoyer(evenement) {
    evenement.preventDefault()
    if (lignes.some((ligne) => !(ligne.compte >= 0))) {
      setErreur('Saisissez une quantité comptée pour chaque produit, 0 s’il n’en reste plus.')
      return
    }
    if (avecEcart.some((ligne) => !saisies[ligne.produit.id].motif)) {
      setErreur('Choisissez un motif pour chaque écart.')
      return
    }
    setErreur(null)
    setEnvoiEnCours(true)
    const { erreur: erreurBase, resultat } = await enregistrerInventaire(
      lignes.map((ligne) => ({ ingredient_id: ligne.produit.id, compte: ligne.compte, motif: saisies[ligne.produit.id].motif || null })),
    )
    setEnvoiEnCours(false)
    if (erreurBase) {
      setErreur(erreurBase)
      afficherToast(erreurBase, 'erreur')
      return
    }
    afficherToast(
      resultat.ecarts === 0
        ? 'Inventaire enregistré : aucun écart.'
        : `Inventaire enregistré : ${resultat.ecarts} écart${resultat.ecarts > 1 ? 's' : ''}, ${formaterMontant(resultat.valeur, 'FCFA')}.`,
    )
    onEnregistre()
  }

  return (
    <section className="pile stocks-ecran">
      <button type="button" className="lien-retour" onClick={onRetour}>
        <Icone nom="retour" /> Stocks
      </button>
      <div>
        <span className="surtitre">Stocks · inventaire</span>
        <h1 className="admin-titre">On compte, on corrige, on explique.</h1>
        <p className="aide">Comptez la réserve. L’appli montre l’écart avec ce qu’elle attendait et vous demande pourquoi.</p>
      </div>

      <form className="stocks-colonnes stocks-colonnes-large" onSubmit={envoyer} noValidate>
        <div className="carte champ tableau-inventaire">
          <div className="ligne-inventaire ligne-inventaire-entete" aria-hidden="true">
            <span>Produit</span>
            <span>Prévu</span>
            <span>Compté</span>
            <span>Écart</span>
            <span>Motif</span>
          </div>
          <ul className="liste-inventaire">
            {lignes.map(({ produit, ecart }) => (
              <li key={produit.id} className={ecart !== 0 ? 'ligne-inventaire ligne-inventaire-ecart' : 'ligne-inventaire'}>
                <strong className="ligne-inventaire-nom">{produit.nom}</strong>
                <span className="ligne-inventaire-prevu mention">{formaterQuantite(produit.quantite, produit.unite)}</span>
                <span className="champ-unite">
                  <input
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-label={`${produit.nom} : quantité comptée en ${produit.unite}`}
                    value={saisies[produit.id]?.compte ?? ''}
                    onChange={(evenement) => modifier(produit.id, { compte: evenement.target.value })}
                  />
                  <span className="mention">{produit.unite}</span>
                </span>
                <span className={ecart === 0 ? 'ligne-inventaire-ecart-valeur texte-feuille' : 'ligne-inventaire-ecart-valeur texte-alerte'}>
                  {ecart === 0 ? 'Juste' : `${ecart > 0 ? '+' : '−'}${formaterQuantite(Math.abs(ecart), produit.unite)}`}
                </span>
                {ecart !== 0 ? (
                  <select
                    className="ligne-inventaire-motif"
                    aria-label={`Motif de l’écart sur ${produit.nom}`}
                    value={saisies[produit.id]?.motif ?? ''}
                    onChange={(evenement) => modifier(produit.id, { motif: evenement.target.value })}
                  >
                    <option value="">Motif…</option>
                    {MOTIFS_ECART.map((motif) => (
                      <option key={motif} value={motif}>{motif}</option>
                    ))}
                  </select>
                ) : (
                  <span className="ligne-inventaire-motif-vide" aria-hidden="true" />
                )}
              </li>
            ))}
          </ul>
        </div>

        <aside className="pile">
          <div className="carte pile-serree">
            <span className="surtitre">Écart de cet inventaire</span>
            <strong className={valeurTotale < 0 ? 'chiffre-nombre texte-alerte' : 'chiffre-nombre'}>{formaterMontant(valeurTotale, 'FCFA')}</strong>
            <span className="mention">
              {avecEcart.length === 0 ? 'Aucun écart pour l’instant' : `${avecEcart.length} produit${avecEcart.length > 1 ? 's' : ''} sur ${lignes.length}, au dernier prix payé`}
            </span>
          </div>
          {erreur && <p className="champ-message texte-alerte" role="alert">{erreur}</p>}
          <button type="submit" className="btn" disabled={envoiEnCours}>
            {envoiEnCours ? 'Enregistrement…' : 'Valider l’inventaire'}
          </button>
          <div className="carte pile-serree">
            <h2 className="sous-titre">Inventaires précédents</h2>
            {inventaires.length === 0 ? (
              <p className="aide">Celui-ci sera le premier. Chaque écart garde son motif et la personne qui l’a saisi.</p>
            ) : (
              <ul className="liste-livraisons">
                {inventaires.map((inventaire) => (
                  <li key={inventaire.id} className="ligne-livraison">
                    <span>{formaterDate(inventaire.cree_le.slice(0, 10))}</span>
                    <strong className={inventaire.ecart_valeur < 0 ? 'texte-alerte' : 'texte-feuille'}>
                      {inventaire.ecarts === 0 ? 'Juste' : formaterMontant(inventaire.ecart_valeur, 'FCFA')}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </form>
    </section>
  )
}
