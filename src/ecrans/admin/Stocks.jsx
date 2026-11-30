// Onglet admin « Stocks » (charte 11.1) : résumé des courses, une carte par ingrédient à commander, les autres sur une ligne, livraisons repliées, en temps réel.
import { useCallback, useEffect, useState } from 'react'
import { chargerBesoins, chargerDernieresLivraisons } from '../../lib/stocks'
import { ajouterJours, dateDuJour, formaterDate, formaterDateHeure, formaterQuantite } from '../../lib/formatage'
import { useTempsReel } from '../../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../../lib/memoireEcrans'
import CarteIngredient from '../../composants/CarteIngredient'
import LigneIngredient from '../../composants/LigneIngredient'
import BlocReplie from '../../composants/BlocReplie'
import FenetreLivraison from '../../composants/FenetreLivraison'
import Vide from '../../composants/Vide'
import Icone from '../../composants/Icone'
import '../../stocks.css'

// Dernières données affichées, réaffichées tout de suite au retour sur l'onglet
const CLE_MEMOIRE = 'admin-stocks'

// « d'aujourd'hui », « de demain » ou « du lundi 23 novembre » : pour finir la phrase « …les réservations ___ »
function libelleDuJour(jour) {
  const aujourdhui = dateDuJour()
  if (jour === aujourdhui) return 'd’aujourd’hui'
  if (jour === ajouterJours(aujourdhui, 1)) return 'de demain'
  return `du ${formaterDate(jour)}`
}

export default function Stocks({ afficherToast }) {
  const [besoins, setBesoins] = useState(() => lireMemoire(CLE_MEMOIRE)?.besoins ?? [])
  const [livraisons, setLivraisons] = useState(() => lireMemoire(CLE_MEMOIRE)?.livraisons ?? [])
  const [chargement, setChargement] = useState(() => !lireMemoire(CLE_MEMOIRE))
  const [erreur, setErreur] = useState(null)
  const [ingredientLivraison, setIngredientLivraison] = useState(null)

  const charger = useCallback(async () => {
    const [resultatBesoins, resultatLivraisons] = await Promise.all([chargerBesoins(), chargerDernieresLivraisons()])
    if (!resultatBesoins.erreur) ecrireMemoire(CLE_MEMOIRE, { besoins: resultatBesoins.besoins, livraisons: resultatLivraisons.livraisons })
    setBesoins(resultatBesoins.besoins)
    setLivraisons(resultatLivraisons.livraisons)
    setErreur(resultatBesoins.erreur)
    setChargement(false)
  }, [])

  useEffect(() => {
    charger()
  }, [charger])

  // Une livraison, un repas servi ou une réservation : tout se recalcule seul
  useTempsReel('ingredients', charger)
  useTempsReel('reservations', charger)

  const jour = besoins[0]?.jour || dateDuJour()
  const repas = Math.max(0, ...besoins.map((ligne) => ligne.repas))
  const libelleJour = libelleDuJour(jour)
  const acommander = besoins.filter((ligne) => ligne.statut !== 'ok')
  const enStock = besoins.filter((ligne) => ligne.statut === 'ok')

  function apresLivraison() {
    setIngredientLivraison(null)
    charger()
  }

  return (
    <section className="pile pilotage">
      <div>
        <h1 className="admin-titre">
          {!chargement && acommander.length > 0 ? 'Quelques courses à prévoir.' : 'Rien ne manque demain.'}
        </h1>
        <p className="aide">
          {repas > 0
            ? `Calculé à partir des ${repas} réservation${repas > 1 ? 's' : ''} ${libelleJour}.`
            : `Aucune réservation ${libelleJour} pour l’instant : seuls les seuils d’alerte comptent.`}
        </p>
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
            <p>{erreur} Vérifiez que supabase/patch_stocks.sql a bien été lancé.</p>
          </div>
        </div>
      )}

      {!chargement && !erreur && besoins.length === 0 && (
        <Vide
          icone="stocks"
          titre="Aucun ingrédient pour l’instant"
          texte="Lancez supabase/donnees_stocks.sql pour ajouter les 10 ingrédients de démonstration."
        />
      )}

      {!chargement && !erreur && besoins.length > 0 && (
        <>
          {acommander.length > 0 ? (
            <section className="carte-vedette carte-courses" aria-labelledby="titre-courses">
              <span className="surtitre texte-alerte">À commander</span>
              <h2 id="titre-courses" className="titre-courses">
                {acommander.length} ingrédient{acommander.length > 1 ? 's' : ''} à commander
              </h2>
              <p className="aide">{acommander.map((ligne) => ligne.nom).join(' · ')}</p>
            </section>
          ) : (
            <section className="carte-vedette carte-courses carte-courses-ok">
              <span className="surtitre texte-feuille">Tout est prêt</span>
              <h2 className="titre-courses"><Icone nom="coche-ronde" className="icone-feuille" /> Aucun ingrédient à commander</h2>
              <p className="aide">Les stocks couvrent toutes les réservations {libelleJour}.</p>
            </section>
          )}

          {acommander.length > 0 && (
            <ul className="stocks-grille">
              {acommander.map((ligne) => (
                <CarteIngredient
                  key={ligne.ingredient_id}
                  ingredient={ligne}
                  libelleJour={libelleJour}
                  onLivraison={setIngredientLivraison}
                />
              ))}
            </ul>
          )}

          {enStock.length > 0 && (
            <section className="pile-serree" aria-labelledby="titre-en-stock">
              <div className="titre-section">
                <h2 id="titre-en-stock">En stock</h2>
                <span className="mention">{enStock.length} ingrédient{enStock.length > 1 ? 's' : ''}</span>
              </div>
              <ul className="carte liste-ingredients">
                {enStock.map((ligne) => (
                  <LigneIngredient key={ligne.ingredient_id} ingredient={ligne} onLivraison={setIngredientLivraison} />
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
              <p className="aide">Touchez « + » sur un ingrédient quand une livraison arrive.</p>
            ) : (
              <ul className="liste-livraisons">
                {livraisons.map((livraison) => (
                  <li key={livraison.id} className="ligne-livraison">
                    <span>
                      <strong>{livraison.ingredients?.nom}</strong>
                      <span className="mention"> · {formaterDateHeure(livraison.cree_le)}</span>
                    </span>
                    <strong className="texte-safran">
                      +{formaterQuantite(livraison.quantite, livraison.ingredients?.unite)}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
          </BlocReplie>
        </>
      )}

      {ingredientLivraison && (
        <FenetreLivraison
          ingredient={ingredientLivraison}
          afficherToast={afficherToast}
          onEnregistre={apresLivraison}
          onFermer={() => setIngredientLivraison(null)}
        />
      )}
    </section>
  )
}
