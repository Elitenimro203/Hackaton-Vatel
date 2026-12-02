// Onglet admin « Stocks » : bon de commande rangé par fournisseur, réserve de chaque produit, dernières livraisons ; mène aux écrans livraison, inventaire et fournisseurs. Temps réel.
import { useCallback, useEffect, useState } from 'react'
import { chargerBesoins, chargerFournisseurs, chargerLivraisons, chargerProduits, depensesDuMois, preparerBonDeCommande } from '../../lib/stocks'
import { ajouterJours, dateDuJour, formaterDate, formaterMontant, formaterNombre, formaterQuantite } from '../../lib/formatage'
import { useTempsReel } from '../../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../../lib/memoireEcrans'
import LigneIngredient, { EnteteReserve } from '../../composants/LigneIngredient'
import BlocReplie from '../../composants/BlocReplie'
import FenetreProduit from '../../composants/FenetreProduit'
import Vide from '../../composants/Vide'
import Icone from '../../composants/Icone'
import StocksLivraison from './StocksLivraison'
import StocksInventaire from './StocksInventaire'
import StocksFournisseurs from './StocksFournisseurs'
import '../../pilotage.css'
import '../../stocks.css'
import { THEME } from '../../lib/etablissement'
import StocksApercu from '../../composants/StocksApercu'

// Dernières données affichées, réaffichées tout de suite au retour sur l'onglet
const CLE_MEMOIRE = 'admin-stocks-v2'

// Appétit (maquette v2) : « Ce qu'il reste en réserve. », une carte par produit et les besoins du prochain service à droite
const STOCKS_V2 = THEME === 'appetit'

// « d'aujourd'hui », « de demain » ou « du lundi 23 novembre » : pour finir la phrase « …les réservations ___ »
function libelleDuJour(jour) {
  const aujourdhui = dateDuJour()
  if (jour === aujourdhui) return 'd’aujourd’hui'
  if (jour === ajouterJours(aujourdhui, 1)) return 'de demain'
  return `du ${formaterDate(jour)}`
}

export default function Stocks({ afficherToast }) {
  const memoire = lireMemoire(CLE_MEMOIRE)
  const [donnees, setDonnees] = useState(() => memoire ?? { besoins: [], produits: [], fournisseurs: [], livraisons: [] })
  const [chargement, setChargement] = useState(() => !memoire)
  const [erreur, setErreur] = useState(null)
  // vue : 'reserve' (l'onglet), 'livraison', 'inventaire' ou 'fournisseurs'
  const [vue, setVue] = useState('reserve')
  const [departLivraison, setDepartLivraison] = useState(null)
  const [fenetreProduit, setFenetreProduit] = useState(null)

  const charger = useCallback(async () => {
    const [besoins, produits, fournisseurs, livraisons] = await Promise.all([
      chargerBesoins(),
      chargerProduits(),
      chargerFournisseurs(),
      chargerLivraisons(),
    ])
    const premiereErreur = besoins.erreur || produits.erreur || fournisseurs.erreur || livraisons.erreur
    const nouvelles = {
      besoins: besoins.besoins,
      produits: produits.produits,
      fournisseurs: fournisseurs.fournisseurs,
      livraisons: livraisons.livraisons,
    }
    if (!premiereErreur) ecrireMemoire(CLE_MEMOIRE, nouvelles)
    setDonnees(nouvelles)
    setErreur(premiereErreur)
    setChargement(false)
  }, [])

  useEffect(() => {
    charger()
  }, [charger])

  // Une livraison, un repas servi ou une réservation : tout se recalcule seul
  useTempsReel('ingredients', charger)
  useTempsReel('reservations', charger)

  const { besoins, produits, fournisseurs, livraisons } = donnees
  const jour = besoins[0]?.jour || dateDuJour()
  const repas = Math.max(0, ...besoins.map((ligne) => ligne.repas))
  const libelleJour = libelleDuJour(jour)
  const commandes = preparerBonDeCommande(besoins, produits, fournisseurs)
  const produitsParId = new Map(produits.map((produit) => [produit.id, produit]))

  // Coût d'une commande au dernier prix payé de chaque produit (0 si aucun prix connu)
  function coutEstime(lignes) {
    return lignes.reduce((total, ligne) => total + ligne.aCommander * (produitsParId.get(ligne.ingredient_id)?.prix_unitaire || 0), 0)
  }

  // La rangée de chiffres, comme Pilotage, File et Insights : commande estimée, produits à surveiller, dépensé ce mois
  const commandeEstimee = commandes.reduce((total, { lignes }) => total + coutEstime(lignes), 0)
  const aSurveiller = besoins.filter((ligne) => ligne.statut !== 'ok').length
  const depenseMois = [...depensesDuMois(livraisons, dateDuJour().slice(0, 7)).values()].reduce((total, montant) => total + montant, 0)

  // Livraison d'un seul produit, pré-remplie avec ce qui manque
  function livrerProduit(ligne) {
    ouvrirLivraison({
      fournisseurId: produitsParId.get(ligne.ingredient_id)?.fournisseur_id ?? null,
      lignes: [{ ingredient_id: ligne.ingredient_id, quantite: ligne.manque > 0 ? Math.ceil(ligne.manque) : '' }],
    })
  }

  function ouvrirLivraison(depart = null) {
    setDepartLivraison(depart)
    setVue('livraison')
  }

  function revenir() {
    setVue('reserve')
    charger()
  }

  async function apresProduit() {
    setFenetreProduit(null)
    await charger()
  }

  if (vue === 'livraison') {
    return (
      <StocksLivraison
        produits={produits}
        fournisseurs={fournisseurs}
        depart={departLivraison}
        afficherToast={afficherToast}
        onRetour={() => setVue('reserve')}
        onEnregistre={revenir}
        onDonneesChangees={charger}
      />
    )
  }
  if (vue === 'inventaire') {
    return <StocksInventaire produits={produits} afficherToast={afficherToast} onRetour={() => setVue('reserve')} onEnregistre={revenir} />
  }
  if (vue === 'fournisseurs') {
    return (
      <StocksFournisseurs
        fournisseurs={fournisseurs}
        produits={produits}
        livraisons={livraisons}
        afficherToast={afficherToast}
        onRetour={() => setVue('reserve')}
        onDonneesChangees={charger}
      />
    )
  }

  return (
    <section className="pile pilotage">
      <div className="stocks-entete">
        {STOCKS_V2 ? (
          <div>
            <span className="surtitre">Réserve · mise à jour à chaque service</span>
            <h1 className="admin-titre">Ce qu’il reste en réserve.</h1>
            <p className="aide">Chaque assiette servie retire ses ingrédients. Vous voyez quoi commander avant de manquer.</p>
          </div>
        ) : (
        <div>
          <h1 className="admin-titre">
            {!chargement && commandes.length > 0 ? 'Quelques commandes à passer.' : 'Rien ne manque demain.'}
          </h1>
          <p className="aide">
            {repas > 0
              ? `Calculé à partir des ${repas} réservation${repas > 1 ? 's' : ''} ${libelleJour} et des recettes.`
              : `Aucune réservation ${libelleJour} pour l’instant : seuls les seuils d’alerte comptent.`}
          </p>
        </div>
        )}
        <div className="stocks-actions">
          <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setFenetreProduit({ produit: null })}>
            <Icone nom="plus" /> Nouveau produit
          </button>
          <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setVue('inventaire')} disabled={produits.length === 0}>
            Inventaire
          </button>
          <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setVue('fournisseurs')}>
            Fournisseurs
          </button>
          <button type="button" className="btn" onClick={() => ouvrirLivraison()} disabled={produits.length === 0}>
            Saisir une livraison
          </button>
        </div>
      </div>

      {chargement && (
        <div className="chargement" aria-label="Chargement des stocks…">
          <div className="squelette squelette-photo" />
          <div className="squelette squelette-ligne" />
          <div className="squelette" />
        </div>
      )}

      {!chargement && erreur && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>Impossible de charger les stocks</strong>
            <p>{erreur} Vérifiez que supabase/patchs/patch_stocks_fournisseurs.sql a bien été lancé.</p>
          </div>
        </div>
      )}

      {!chargement && !erreur && produits.length === 0 && (
        <Vide
          icone="stocks"
          titre="Aucun produit pour l’instant"
          texte="Créez vos produits avec la quantité que vous avez en réserve aujourd’hui : ce sera votre premier inventaire."
          libelleBouton="Créer le premier produit"
          onAction={() => setFenetreProduit({ produit: null })}
        />
      )}

      {!chargement && !erreur && produits.length > 0 && (
        <>
          {STOCKS_V2 && (
            <StocksApercu
              besoins={besoins}
              repas={repas}
              libelleJour={libelleJour}
              onModifier={(ligne) => setFenetreProduit({ produit: produitsParId.get(ligne.ingredient_id) })}
              onLivraison={livrerProduit}
            />
          )}

          {!STOCKS_V2 && (
          <section className="pilotage-chiffres" aria-label="Les chiffres des stocks">
            <div className="carte-vedette pilotage-vedette">
              <span className="surtitre">Commande estimée</span>
              <span className="chiffre-vedette">
                {formaterNombre(commandeEstimee)}
                <small>FCFA</small>
              </span>
              <p className="mention">
                {commandes.length > 0
                  ? `${commandes.length} fournisseur${commandes.length > 1 ? 's' : ''} à appeler, au dernier prix payé`
                  : 'Rien à commander : la réserve couvre les repas prévus'}
              </p>
            </div>
            <div className="chiffre pilotage-chiffre">
              <span className="chiffre-nombre">
                {aSurveiller}
                <span className="chiffre-unite">/ {produits.length}</span>
              </span>
              <span className="chiffre-libelle">Produits à surveiller</span>
            </div>
            <div className="chiffre pilotage-chiffre">
              <span className="chiffre-nombre">
                {formaterNombre(depenseMois)}
                <span className="chiffre-unite">FCFA</span>
              </span>
              <span className="chiffre-libelle">Livraisons facturées ce mois</span>
            </div>
          </section>
          )}

          {commandes.length > 0 ? (
            <section className="pile-serree" aria-labelledby="titre-commandes">
              <div className="titre-section">
                <h2 id="titre-commandes">À commander</h2>
                <span className="mention">
                  {commandes.length} fournisseur{commandes.length > 1 ? 's' : ''}
                  {commandeEstimee > 0 ? ` · environ ${formaterMontant(commandeEstimee, 'FCFA')}` : ''}
                </span>
              </div>
              <ul className="stocks-grille">
                {commandes.map(({ fournisseur, lignes }) => (
                  <li key={fournisseur?.id ?? 'aucun'} className="carte carte-commande">
                    <div className="espace-entre">
                      <h3 className="ingredient-nom">{fournisseur ? fournisseur.nom : 'Sans fournisseur'}</h3>
                      {lignes.some((ligne) => ligne.statut === 'rupture') && <span className="badge badge-erreur">Pour demain</span>}
                    </div>
                    {fournisseur?.passage && <span className="mention">{fournisseur.passage}</span>}
                    {!fournisseur && <p className="aide">Touchez un produit plus bas pour lui donner un fournisseur habituel.</p>}
                    <ul className="liste-courses">
                      {lignes.map((ligne) => (
                        <li key={ligne.ingredient_id} className="ligne-course">
                          <span>
                            <strong>{ligne.nom}</strong>
                            <span className="mention"> · reste {formaterQuantite(ligne.quantite, ligne.unite)}</span>
                          </span>
                          <strong className={ligne.statut === 'rupture' ? 'texte-alerte' : 'texte-safran'}>
                            {formaterQuantite(ligne.aCommander, ligne.unite)}
                          </strong>
                        </li>
                      ))}
                    </ul>
                    {coutEstime(lignes) > 0 && (
                      <p className="commande-estimation">
                        <span className="mention">Estimation au dernier prix</span>
                        <strong>{formaterMontant(coutEstime(lignes), 'FCFA')}</strong>
                      </p>
                    )}
                    <div className="commande-actions">
                      {fournisseur?.telephone && (
                        <a className="btn btn-secondaire" href={`tel:${fournisseur.telephone.replace(/\s/g, '')}`}>
                          <Icone nom="telephone" /> Appeler
                        </a>
                      )}
                      <button
                        type="button"
                        className="btn btn-secondaire"
                        onClick={() =>
                          ouvrirLivraison({
                            fournisseurId: fournisseur?.id ?? null,
                            lignes: lignes.map((ligne) => ({ ingredient_id: ligne.ingredient_id, quantite: ligne.aCommander })),
                          })
                        }
                      >
                        <Icone nom="plus" /> Livraison reçue
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section className="carte-vedette carte-courses carte-courses-ok">
              <span className="surtitre texte-feuille">Tout est prêt</span>
              <h2 className="titre-courses"><Icone nom="coche-ronde" className="icone-feuille" /> Rien à commander</h2>
              <p className="aide">La réserve couvre les réservations {libelleJour} et reste au-dessus des seuils.</p>
            </section>
          )}

          {!STOCKS_V2 && (
          <section className="pile-serree" aria-labelledby="titre-reserve">
            <div className="titre-section">
              <h2 id="titre-reserve">En réserve</h2>
              <span className="mention">{produits.length} produit{produits.length > 1 ? 's' : ''}</span>
            </div>
            <ul className="carte liste-ingredients liste-reserve">
              <EnteteReserve />
              {besoins.map((ligne) => (
                <LigneIngredient
                  key={ligne.ingredient_id}
                  ingredient={ligne}
                  nomFournisseur={fournisseurs.find((fournisseur) => fournisseur.id === produitsParId.get(ligne.ingredient_id)?.fournisseur_id)?.nom}
                  onModifier={() => setFenetreProduit({ produit: produitsParId.get(ligne.ingredient_id) })}
                  onLivraison={() => livrerProduit(ligne)}
                />
              ))}
            </ul>
          </section>
          )}

          <BlocReplie
            carte
            titre="Dernières livraisons"
            resume={livraisons.length === 0 ? 'Aucune pour l’instant' : `${livraisons.length} enregistrée${livraisons.length > 1 ? 's' : ''}`}
          >
            {livraisons.length === 0 ? (
              <p className="aide">Touchez « Saisir une livraison » quand un fournisseur passe.</p>
            ) : (
              <ul className="liste-livraisons">
                {livraisons.slice(0, 8).map((livraison) => (
                  <li key={livraison.id} className="ligne-livraison">
                    <span>
                      <strong>{livraison.fournisseurs?.nom || 'Sans fournisseur'}</strong>
                      <span className="mention">
                        {' '}· {formaterDate(livraison.recue_le)} · {livraison.mouvements_stock.map((ligne) => ligne.ingredients?.nom).filter(Boolean).join(', ')}
                      </span>
                    </span>
                    {livraison.montant ? <strong className="texte-safran">{formaterMontant(livraison.montant, 'FCFA')}</strong> : null}
                  </li>
                ))}
              </ul>
            )}
          </BlocReplie>
        </>
      )}

      {fenetreProduit && (
        <FenetreProduit
          produit={fenetreProduit.produit}
          fournisseurs={fournisseurs}
          afficherToast={afficherToast}
          onEnregistre={apresProduit}
          onFermer={() => setFenetreProduit(null)}
        />
      )}
    </section>
  )
}
