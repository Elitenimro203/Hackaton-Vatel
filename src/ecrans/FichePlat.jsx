// Fiche d'un plat : photo, puis une feuille arrondie (nom, verdict allergies juste sous le nom, créneau) et la barre « prix · Je réserve » collée en bas (reserver()).
import { useCallback, useEffect, useState } from 'react'
import { prixPourProfil } from '../lib/menus'
import { reservationFermee, reserverRepas } from '../lib/reservations'
import { allergenesARisque, alternativeCompatible, nommerAllergenes, resumerProfil } from '../lib/allergenes'
import { libelleRegime, listerAutresAllergies, raisonRegimeDuMenu, regimeEstPersonnel, soupconAutreAllergie } from '../lib/regimes'
import { chargerAllergiesLibresDuPlat } from '../lib/allergies'
import { chargerAffluence } from '../lib/affluence'
import { creneauConseille, preparerCreneaux } from '../lib/fileAttente'
import { formaterCreneau, formaterDateCourte, formaterMontant, HORAIRE_SERVICE } from '../lib/formatage'
import { vibrer } from '../lib/transitions'
import BadgesAllergenes from '../composants/BadgesAllergenes'
import FenetreAllergie from '../composants/FenetreAllergie'
import ChoixCreneau from '../composants/ChoixCreneau'
import BarreCommande from '../composants/BarreCommande'
import Icone from '../composants/Icone'
import '../reservation.css'

const DUREE_VERIFICATION = 900

const problemeLibre = (allergie, menu) => Boolean(soupconAutreAllergie(allergie, menu))

// La formule autour du plat : « Avec ton plat : carottes râpées, papaye et bissap. »
function decrireAccompagnements(menu) {
  const morceaux = [menu.entree, menu.dessert, menu.boisson].filter(Boolean).map((texte) => texte.toLowerCase())
  if (morceaux.length === 0) return 'Préparé ce matin par la cantine.'
  const fin = morceaux.pop()
  return `Avec ton plat : ${morceaux.length > 0 ? `${morceaux.join(', ')} et ${fin}` : fin}.`
}

// Le menu tel qu'il a été réservé : avec le nom et la photo du plat de remplacement si besoin
function menuReserve(menu, alternative) {
  if (!alternative) return menu
  return { ...menu, plat: menu.plat_alternatif, photo_url: menu.photo_alternative || menu.photo_url }
}

export default function FichePlat({ menu, profil, afficherToast, onRetour, onReserve, onModifierProfil }) {
  const [verificationEnCours, setVerificationEnCours] = useState(true)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [risquesFenetre, setRisquesFenetre] = useState(null)
  const [creneaux, setCreneaux] = useState([])
  const [creneauChoisi, setCreneauChoisi] = useState(null)
  const allergies = profil.allergies || []
  // Allergies écrites à la main retrouvées dans le plat (nom + ingrédients de la recette), vérifiées par la base
  const [allergiesLibres, setAllergiesLibres] = useState([])
  const risques = [...allergenesARisque(menu.allergenes, allergies), ...allergiesLibres]
  const regime = profil.regime || 'aucun'
  const raisonRegime = raisonRegimeDuMenu(menu, profil)
  const avecAlternative = alternativeCompatible(menu, allergies, regime)
  const proposerRemplacement = risques.length === 0 && Boolean(raisonRegime) && avecAlternative
  const resumeProfil = resumerProfil(profil)
  const prix = prixPourProfil(menu, profil)
  const soldeInsuffisant = profil.solde < prix
  const fermee = reservationFermee(menu.jour)

  // Affluence du jour par créneau ; si le module n'est pas installé, on réserve simplement sans créneau
  const chargerCreneaux = useCallback(async () => {
    const resultat = await chargerAffluence(menu.jour)
    if (resultat.erreur || resultat.creneaux.length === 0) {
      setCreneaux([])
      setCreneauChoisi(null)
      return
    }
    const prepares = preparerCreneaux(resultat.creneaux, resultat.reglages)
    setCreneaux(prepares)
    setCreneauChoisi(creneauConseille(prepares))
  }, [menu.jour])

  useEffect(() => {
    if (!fermee) chargerCreneaux()
  }, [fermee, chargerCreneaux])

  useEffect(() => {
    let actif = true
    chargerAllergiesLibresDuPlat(profil.autre_allergie, menu.id).then((resultat) => {
      if (!actif) return
      // Base pas encore à jour : on se rabat sur le nom du plat
      if (resultat.erreur) setAllergiesLibres(listerAutresAllergies(profil.autre_allergie).filter((allergie) => problemeLibre(allergie, menu)))
      else setAllergiesLibres(resultat.allergies)
    })
    return () => {
      actif = false
    }
  }, [profil.autre_allergie, menu])

  // L'anneau « Analyse de ton profil… » tourne un court instant avant le verdict
  useEffect(() => {
    const minuteur = setTimeout(() => setVerificationEnCours(false), DUREE_VERIFICATION)
    return () => clearTimeout(minuteur)
  }, [])

  async function reserver({ accepteAllergie = false, alternative = false } = {}) {
    setEnvoiEnCours(true)
    const { erreur, alerteAllergie } = await reserverRepas(menu.id, { accepteAllergie, alternative, creneau: creneauChoisi })
    setEnvoiEnCours(false)

    // La base a trouvé un allergène du profil : on ouvre la fenêtre d'alerte au lieu de réserver
    if (erreur && alerteAllergie) {
      setRisquesFenetre(alerteAllergie)
      return
    }
    if (erreur) {
      afficherToast(erreur, 'erreur')
      if (creneauChoisi) chargerCreneaux()
      return
    }

    setRisquesFenetre(null)
    vibrer()
    if (alerteAllergie) afficherToast('C’est réservé. Ton parent a été prévenu.')
    else if (alternative) afficherToast(`C’est réservé : ${menu.plat_alternatif}.`)
    else if (creneauChoisi) afficherToast(`C’est réservé ! Passe à ${formaterCreneau(creneauChoisi)}.`)
    else afficherToast(`C’est réservé ! ${formaterMontant(prix)} débités de ton solde.`)
    onReserve(menuReserve(menu, alternative))
  }

  function demanderReservation() {
    if (risques.length > 0) setRisquesFenetre(risques)
    else reserver({ alternative: proposerRemplacement })
  }

  function texteBouton() {
    if (envoiEnCours) return 'Réservation…'
    if (fermee) return 'Réservations fermées'
    if (soldeInsuffisant) return 'Solde insuffisant'
    if (risques.length > 0 && avecAlternative) return 'Trouver mon alternative'
    if (proposerRemplacement) return 'Prendre le remplacement'
    return 'Je réserve'
  }

  // Ce que dit la barre du bas, au-dessus du bouton
  function detailBarre() {
    if (fermee) return 'On réserve au plus tard la veille à 18 h.'
    if (soldeInsuffisant) return `Ton solde : ${formaterMontant(profil.solde)}`
    if (creneauChoisi) return `Passage à ${formaterCreneau(creneauChoisi)}`
    return `Reste ${formaterMontant(profil.solde - prix)} sur ton solde`
  }

  return (
    <section className={risques.length > 0 ? 'pile fiche fiche-risque' : 'pile fiche'}>
      <div className="plat-vedette fiche-photo">
        {menu.photo_url && <img className="plat-vedette-photo vt-photo-fiche" src={menu.photo_url} alt={menu.plat} fetchPriority="high" decoding="async" />}
        <div className="plat-vedette-haut">
          <button type="button" className="btn-retour" onClick={onRetour} aria-label="Retour au menu">
            <Icone nom="retour" />
          </button>
          <span className="surtitre fiche-surtitre">{formaterDateCourte(menu.jour)}</span>
          <span className="pastille-solde" aria-label="Ton solde">
            <Icone nom="portefeuille" />
            {formaterMontant(profil.solde)}
          </span>
        </div>
      </div>

      <div className="fiche-feuille pile">
        <span className="poignee" aria-hidden="true" />
        <div className="fiche-titre">
          <h1 className="nom-plat-fiche">{menu.plat}</h1>
          {/* Le prix est déjà dans la barre du bas ; ici seulement quand la barre ne l'affiche pas */}
          {(fermee || soldeInsuffisant) && <span className="prix prix-vedette">{formaterMontant(prix)}</span>}
        </div>

        {/* Le verdict du profil juste sous le nom : c'est la première chose à lire, surtout pour un plat à risque */}
        {verificationEnCours && (
          <div className="verdict" role="status">
            <span className="anneau" aria-hidden="true" />
            <p className="verdict-texte">Analyse de ton profil…</p>
          </div>
        )}

        {!verificationEnCours && risques.length === 0 && !raisonRegime && (
          <div className="verdict verdict-ok" role="status">
            <Icone nom="bouclier" />
            <p className="verdict-texte">{resumeProfil ? 'Bon pour toi : profil vérifié' : 'Aucune allergie déclarée'}</p>
            <button type="button" className="btn-lien" onClick={onModifierProfil}>Modifier</button>
          </div>
        )}

        {!verificationEnCours && risques.length === 0 && raisonRegime && (
          <div className="verif verif-danger" role="alert">
            <Icone nom="alerte" className="verif-icone" />
            <div>
              <p className="verif-titre">
                {regimeEstPersonnel(regime) ? `À vérifier : ${libelleRegime(regime).toLowerCase()}` : `Hors de ton régime ${libelleRegime(regime).toLowerCase()}`}
              </p>
              <p className="verif-texte">
                {regimeEstPersonnel(regime) ? 'Le nom du plat le laisse penser, demande à la cantine' : raisonRegime}.{' '}
                {avecAlternative ? `Le plat de remplacement te va : ${menu.plat_alternatif}.` : 'Pas de remplacement ce jour-là.'}
              </p>
            </div>
          </div>
        )}

        {!verificationEnCours && risques.length > 0 && (
          <div className="verif verif-danger" role="alert">
            <Icone nom="alerte" className="verif-icone" />
            <div>
              <p className="verif-titre">Contient {nommerAllergenes(risques)}</p>
              <p className="verif-texte">
                {avecAlternative ? 'Un plat de remplacement t’attend.' : 'C’est noté dans ton profil. Choisis plutôt un autre plat du jour.'}
              </p>
            </div>
          </div>
        )}

        <p className="phrase-gourmande">{decrireAccompagnements(menu)}</p>
        <div className="rangee-pastilles">
          <span className="pastille-mini"><Icone nom="horloge" />{HORAIRE_SERVICE}</span>
          <span className="pastille-mini"><Icone nom="flamme" />Fait ce matin</span>
        </div>

      <BadgesAllergenes allergenes={menu.allergenes} allergiesProfil={allergies} />

      {soldeInsuffisant && !fermee && (
        <div className="alerte alerte-attention" role="alert">
          <Icone nom="carte-bancaire" />
          <div>
            <strong>Il te manque {formaterMontant(prix - profil.solde)}</strong>
            <p>Recharge ton solde ou demande à ton parent, puis reviens réserver.</p>
          </div>
        </div>
      )}

      {!fermee && !soldeInsuffisant && creneaux.length > 0 && (
        <ChoixCreneau creneaux={creneaux} creneauChoisi={creneauChoisi} onChoisir={setCreneauChoisi} />
      )}

      {proposerRemplacement && !fermee && !soldeInsuffisant && (
        <button type="button" className="btn btn-discret" onClick={() => reserver()} disabled={envoiEnCours || verificationEnCours}>
          Réserver ce plat quand même
        </button>
      )}

      </div>

      <BarreCommande
        prix={fermee || soldeInsuffisant ? null : formaterMontant(prix)}
        detail={detailBarre()}
        libelle={texteBouton()}
        desactive={envoiEnCours || verificationEnCours || fermee || soldeInsuffisant}
        onValider={demanderReservation}
      />

      {risquesFenetre && (
        <FenetreAllergie
          menu={menu}
          profil={profil}
          risques={risquesFenetre}
          prix={prix}
          envoiEnCours={envoiEnCours}
          onReserverAlternative={() => reserver({ alternative: true })}
          onReserverQuandMeme={() => reserver({ accepteAllergie: true })}
          onFermer={() => setRisquesFenetre(null)}
        />
      )}
    </section>
  )
}
