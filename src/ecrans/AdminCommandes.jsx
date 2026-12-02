// Onglet Service de l'admin, façon écran de cuisine : 3 compteurs en direct, scan ou code au comptoir, convives à surveiller, répartition par plat et convives, en temps réel.
import { useCallback, useEffect, useState } from 'react'
import { chargerAllergiesDuJour, chargerDeuxProchainsJoursDeService } from '../lib/allergies'
import { chargerCommandesDuJour, phaseDuService, repartirParPlat, servirRepas } from '../lib/service'
import { lireTicketParJeton } from '../lib/comptoir'
import { dateDuJour, formaterDate, formaterHeure, HORAIRE_SERVICE } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import GuichetRetrait from '../composants/GuichetRetrait'
import RepartitionPlats from '../composants/RepartitionPlats'
import ListeConvives from '../composants/ListeConvives'
import CarteAllergiesDuJour from '../composants/CarteAllergiesDuJour'
import ChiffreAnime from '../composants/ChiffreAnime'
import Vide from '../composants/Vide'
import Icone from '../composants/Icone'
import '../commandes.css'
import { MOTS, THEME } from '../lib/etablissement'
import ServiceDirect from '../composants/ServiceDirect'

// Dernières données affichées, réaffichées tout de suite au retour sur l'onglet
const CLE_MEMOIRE = 'admin-service'

const UNE_MINUTE = 60 * 1000

// Ce que dit l'écran selon le moment de la journée
const TEXTES_PHASE = {
  avant: { titre: 'Le service se prépare.', phrase: 'Ouverture du comptoir à 12 h.', libelleTotal: 'repas à préparer' },
  pendant: { titre: 'Service en cours.', phrase: 'Comptoir ouvert jusqu’à 14 h.', libelleTotal: 'repas à servir' },
  apres: { titre: 'Service terminé.', phrase: 'Le bilan du jour, ticket par ticket.', libelleTotal: 'repas réservés' },
}

// Appétit (maquette v2) : avancement plat par plat et prochains passages côte à côte ; le guichet et la liste s'ouvrent à la demande
const SERVICE_V2 = THEME === 'appetit'
const TITRES_V2 = { avant: 'Le service se prépare.', pendant: 'Le service, en direct.', apres: 'Service terminé.' }

export default function AdminCommandes({ afficherToast, onVoirMenus }) {
  const aujourdhui = dateDuJour()
  const enMemoire = lireMemoire(CLE_MEMOIRE)
  const [jour, setJour] = useState(enMemoire?.jour ?? aujourdhui)
  const [commandes, setCommandes] = useState(enMemoire?.commandes ?? [])
  const [allergies, setAllergies] = useState(enMemoire?.allergies ?? [])
  const [chargement, setChargement] = useState(!enMemoire)
  const [erreur, setErreur] = useState(null)
  const [miseAJour, setMiseAJour] = useState(null)
  const [resultat, setResultat] = useState(null)
  const [numeroResultat, setNumeroResultat] = useState(0)
  const [codeEnCours, setCodeEnCours] = useState(null)
  const [lendemain, setLendemain] = useState(enMemoire?.lendemain ?? null)
  const [maintenant, setMaintenant] = useState(() => new Date())
  const [guichetOuvert, setGuichetOuvert] = useState(false)
  const [listeOuverte, setListeOuverte] = useState(false)
  const estAujourdhui = jour === aujourdhui
  const phase = estAujourdhui ? phaseDuService(maintenant) : 'avant'
  const textes = TEXTES_PHASE[phase]

  // Le titre change seul à 12 h et à 14 h
  useEffect(() => {
    const minuteur = setInterval(() => setMaintenant(new Date()), UNE_MINUTE)
    return () => clearInterval(minuteur)
  }, [])

  // Jour affiché : aujourd'hui s'il a un menu, sinon le prochain jour de service
  const charger = useCallback(async () => {
    const jours = await chargerDeuxProchainsJoursDeService(aujourdhui)
    const prochain = { jour: jours.prochain, erreur: jours.erreur }
    const suivant = { jour: jours.suivant }
    const [resultatCommandes, resultatAllergies, resultatSuivant] = await Promise.all([
      chargerCommandesDuJour(prochain.jour),
      chargerAllergiesDuJour(prochain.jour),
      chargerCommandesDuJour(suivant.jour),
    ])
    const nouveauLendemain = { jour: suivant.jour, total: resultatSuivant.commandes.length }
    if (!prochain.erreur && !resultatCommandes.erreur && !resultatAllergies.erreur) {
      ecrireMemoire(CLE_MEMOIRE, { jour: prochain.jour, commandes: resultatCommandes.commandes, allergies: resultatAllergies.lignes, lendemain: nouveauLendemain })
    }
    setJour(prochain.jour)
    setLendemain(nouveauLendemain)
    setCommandes(resultatCommandes.commandes)
    setAllergies(resultatAllergies.lignes)
    setErreur(prochain.erreur || resultatCommandes.erreur || resultatAllergies.erreur)
    setMiseAJour(new Date())
    setChargement(false)
  }, [aujourdhui])

  useEffect(() => {
    charger()
  }, [charger])

  // Une réservation ou un service arrive (ici ou sur un autre poste) : tout se met à jour seul
  useTempsReel('reservations', charger)

  // Même fonction pour le champ du guichet et pour le bouton « Servi » d'une ligne
  async function servir(code, depuisLaListe = false) {
    setCodeEnCours(code)
    const reponse = await servirRepas(code)
    setCodeEnCours(null)

    if (reponse.erreur) {
      afficherToast(reponse.erreur, 'erreur')
      return
    }
    setResultat(reponse.resultat)
    setNumeroResultat((numero) => numero + 1)
    if (depuisLaListe) {
      const servi = reponse.resultat.ok
      afficherToast(servi ? `Repas servi à ${reponse.resultat.prenom} : ${reponse.resultat.plat}.` : reponse.resultat.message, servi ? 'succes' : 'erreur')
    }
    if (reponse.resultat.ok) charger()
  }

  // QR scanné au guichet : le jeton est vérifié par la base, puis le ticket est servi comme avec son code
  async function servirParJeton(jeton) {
    setCodeEnCours('qr')
    const lecture = await lireTicketParJeton(jeton)
    setCodeEnCours(null)
    if (lecture.erreur) {
      afficherToast(lecture.erreur, 'erreur')
      return
    }
    if (lecture.ticket.resultat === 'a_remettre') {
      await servir(lecture.ticket.code_retrait)
      return
    }
    setResultat(lecture.ticket)
    setNumeroResultat((numero) => numero + 1)
  }

  const total = commandes.length
  const servis = commandes.filter((commande) => commande.statut === 'servie').length
  const restant = total - servis
  const plats = repartirParPlat(commandes)
  // Aucune réservation : une seule carte claire au lieu de trois zéros, d'un guichet vide et de deux blocs vides
  const aucuneReservation = !chargement && !erreur && total === 0

  if (SERVICE_V2) {
    return (
      <section className="pile">
        <header className="pilotage-entete-v2">
          <div>
            <span className="surtitre">{formaterDate(jour)} · {HORAIRE_SERVICE}</span>
            <h1 className="admin-titre">{estAujourdhui ? TITRES_V2[phase] : 'Le prochain service.'}</h1>
            <p className="aide">{phase === 'apres' ? 'Le bilan du jour, plat par plat, et qui n’est pas venu.' : 'Ce qui reste à remettre, plat par plat, et qui arrive au comptoir.'}</p>
          </div>
          {phase !== 'apres' && !aucuneReservation && (
            <button type="button" className="btn" onClick={() => setGuichetOuvert(!guichetOuvert)} aria-expanded={guichetOuvert}>
              {guichetOuvert ? 'Fermer le comptoir' : 'Ouvrir le comptoir'}
            </button>
          )}
        </header>

        {guichetOuvert && phase !== 'apres' && !aucuneReservation && (
          <GuichetRetrait
            resultat={resultat}
            numeroResultat={numeroResultat}
            enCours={Boolean(codeEnCours)}
            onServir={(code) => servir(code)}
            onScan={servirParJeton}
          />
        )}

        {chargement && (
          <div className="chargement" aria-label="Chargement des commandes…">
            <div className="squelette squelette-ligne" />
            <div className="squelette" />
          </div>
        )}

        {!chargement && erreur && (
          <div className="alerte alerte-erreur" role="alert">
            <Icone nom="alerte" />
            <div>
              <strong>Impossible de charger les commandes</strong>
              <p>{erreur}</p>
            </div>
          </div>
        )}

        {aucuneReservation && (
          <div className="carte">
            <Vide
              icone="a-table"
              titre={`Aucune réservation pour le ${formaterDate(jour)} pour l’instant`}
              texte={`Les ${MOTS.convives} réservent jusqu’à la veille 18 h. Vérifiez que le menu est en ligne.`}
              libelleBouton="Voir les menus"
              onAction={onVoirMenus}
            />
          </div>
        )}

        {!chargement && !erreur && !aucuneReservation && (
          <>
            <ServiceDirect
              plats={plats}
              commandes={commandes}
              allergies={allergies}
              termine={phase === 'apres'}
              enDirect={estAujourdhui && phase === 'pendant'}
              listeOuverte={listeOuverte}
              onVoirListe={() => setListeOuverte(!listeOuverte)}
            />
            {allergies.length > 0 && <CarteAllergiesDuJour lignes={allergies} jour={jour} estAujourdhui={estAujourdhui} />}
            {lendemain && lendemain.jour !== jour && (
              <p className="rappel-ligne premiere-majuscule">
                <Icone nom="calendrier" />
                <span>{formaterDate(lendemain.jour)} : <strong>{lendemain.total} repas réservé{lendemain.total > 1 ? 's' : ''}</strong>. Fermé la veille à 18&nbsp;h.</span>
              </p>
            )}
            {listeOuverte && (
              <ListeConvives
                commandes={commandes}
                peutServir={estAujourdhui}
                codeEnCours={codeEnCours}
                onServir={(code) => servir(code, true)}
                onVoirMenus={onVoirMenus}
              />
            )}
          </>
        )}
      </section>
    )
  }

  return (
    <section className="pile">
      <div>
        <div className="service-entete">
          <h1 className="admin-titre">{textes.titre}</h1>
          {estAujourdhui && phase !== 'apres' && <span className="service-direct">En direct</span>}
        </div>
        <p className="aide">Service de {HORAIRE_SERVICE}</p>
      </div>

      {!chargement && !erreur && !estAujourdhui && (
        <p className="rappel-ligne" role="status">
          <Icone nom="calendrier" />
          <span>Pas de service aujourd’hui : voici les commandes du <strong>{formaterDate(jour)}</strong>.</span>
        </p>
      )}

      {!chargement && !erreur && !aucuneReservation && (
        <section aria-label="Compteurs du service">
          <div className="kpis-service">
            <div className="kpi-service">
              <strong><ChiffreAnime valeur={total} /></strong>
              <span>réservés</span>
            </div>
            <div className="kpi-service kpi-service-ok">
              <strong><ChiffreAnime valeur={servis} /></strong>
              <span>servi{servis > 1 ? 's' : ''}</span>
            </div>
            <div className="kpi-service kpi-service-attente">
              <strong><ChiffreAnime valeur={restant} /></strong>
              <span>{phase === 'apres' ? `pas retiré${restant > 1 ? 's' : ''}` : 'à servir'}</span>
            </div>
          </div>
          <p className="mention">{textes.phrase} Mis à jour à {formaterHeure(miseAJour)}.</p>
        </section>
      )}

      {phase !== 'apres' && !aucuneReservation && (
        <GuichetRetrait
          resultat={resultat}
          numeroResultat={numeroResultat}
          enCours={Boolean(codeEnCours)}
          onServir={(code) => servir(code)}
          onScan={servirParJeton}
        />
      )}

      {chargement && (
        <div className="chargement" aria-label="Chargement des commandes…">
          <div className="squelette squelette-ligne" />
          <div className="squelette squelette-photo" />
          <div className="squelette" />
        </div>
      )}

      {!chargement && erreur && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>Impossible de charger les commandes</strong>
            <p>{erreur}</p>
          </div>
        </div>
      )}

      {aucuneReservation && (
        <div className="carte">
          <Vide
            icone="a-table"
            titre={`Aucune réservation pour le ${formaterDate(jour)} pour l’instant`}
            texte={
              lendemain && lendemain.jour !== jour && lendemain.total > 0
                ? `Les ${MOTS.convives} réservent jusqu’à la veille 18 h. Déjà ${lendemain.total} repas réservé${lendemain.total > 1 ? 's' : ''} pour le ${formaterDate(lendemain.jour)}.`
                : `Les ${MOTS.convives} réservent jusqu’à la veille 18 h. Vérifiez que le menu est en ligne.`
            }
            libelleBouton="Voir les menus"
            onAction={onVoirMenus}
          />
        </div>
      )}

      {!chargement && !erreur && !aucuneReservation && (
        <>
          {allergies.length > 0 && <CarteAllergiesDuJour lignes={allergies} jour={jour} estAujourdhui={estAujourdhui} />}

          {phase === 'apres' && lendemain && lendemain.jour !== jour && (
            <p className="rappel-ligne premiere-majuscule">
              <Icone nom="calendrier" />
              <span>{formaterDate(lendemain.jour)} : <strong>{lendemain.total} repas réservé{lendemain.total > 1 ? 's' : ''}</strong>. Fermé la veille à 18&nbsp;h.</span>
            </p>
          )}

          {plats.length > 0 && <RepartitionPlats plats={plats} total={total} termine={phase === 'apres'} />}

          <div className="commandes-bas">
            {allergies.length === 0 && <CarteAllergiesDuJour lignes={allergies} jour={jour} estAujourdhui={estAujourdhui} />}
            <ListeConvives
              commandes={commandes}
              peutServir={estAujourdhui}
              titre={phase === 'apres' ? 'Les convives du jour' : undefined}
              codeEnCours={codeEnCours}
              onServir={(code) => servir(code, true)}
              onVoirMenus={onVoirMenus}
            />
          </div>
        </>
      )}
    </section>
  )
}
