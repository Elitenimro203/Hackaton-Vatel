// Onglet Mes repas de l'élève : solde sur une ligne, puis deux vues (solde et choix de vue à gauche, tickets à droite sur ordinateur). « À venir » : ticket QR avec suivi en 4 étapes, annulation discrète (veille 18 h, puis « Je ne viendrai pas » jusqu'à 10 h). « Passés » : repas à noter, historique, derniers mouvements.
import { useCallback, useEffect, useState } from 'react'
import {
  absencePossible,
  annulerReservation,
  chargerHistoriqueReservations,
  reservationFermee,
  signalerAbsence,
  statutAffiche,
} from '../lib/reservations'
import { chargerMesMouvements } from '../lib/mouvements'
import { chargerMesAvis } from '../lib/avis'
import { PRIX_ELEVE_PAR_DEFAUT, PRIX_EMPLOYE_PAR_DEFAUT } from '../lib/menus'
import { dateDuJour, formaterDate, formaterDateCourte, formaterMontant, prenomAffiche } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import TicketCompact from '../composants/TicketCompact'
import CodeComptoir from '../composants/CodeComptoir'
import NoterRepas from '../composants/NoterRepas'
import Vide from '../composants/Vide'
import ListeMouvements from '../composants/ListeMouvements'
import ChiffreAnime from '../composants/ChiffreAnime'
import Icone from '../composants/Icone'
import '../reservation.css'
import '../recharge.css'
import { t } from '../lib/langue'
import { RESTAURANT_PERSONNEL, THEME } from '../lib/etablissement'

const MOUVEMENTS_VISIBLES = 3

// Maison et Palace gardent le solde sur une ligne sous le titre ; Appétit le laisse dans l'en-tête (maquette v2)
const SOLDE_EN_LIGNE = THEME !== 'appetit'

function estAVenir(reservation, aujourdhui) {
  return reservation.statut === 'reservee' && reservation.menus.jour >= aujourdhui
}

export default function MesRepas({ profil, afficherToast, onVoirMenu, onRecharger }) {
  const cleMemoire = `mes-repas:${profil.id}`
  const [reservations, setReservations] = useState(() => lireMemoire(cleMemoire)?.reservations ?? [])
  const [mouvements, setMouvements] = useState(() => lireMemoire(cleMemoire)?.mouvements ?? [])
  const [avis, setAvis] = useState(() => lireMemoire(cleMemoire)?.avis ?? {})
  const [chargement, setChargement] = useState(() => !lireMemoire(cleMemoire))
  const [erreur, setErreur] = useState(null)
  const [aAnnuler, setAAnnuler] = useState(null)
  const [enAbsence, setEnAbsence] = useState(false)
  const [annulationEnCours, setAnnulationEnCours] = useState(false)
  const [vue, setVue] = useState('tickets')
  const [tousLesMouvements, setTousLesMouvements] = useState(false)
  const [ticketMontre, setTicketMontre] = useState(null)
  const aujourdhui = dateDuJour()
  const prixRepas = profil.type_usager === 'employe' ? PRIX_EMPLOYE_PAR_DEFAUT : PRIX_ELEVE_PAR_DEFAUT

  const charger = useCallback(async () => {
    const [resultatReservations, resultatMouvements, resultatAvis] = await Promise.all([
      chargerHistoriqueReservations(profil.id),
      chargerMesMouvements(profil.id),
      chargerMesAvis(profil.id),
    ])
    if (!resultatReservations.erreur && !resultatMouvements.erreur) {
      ecrireMemoire(cleMemoire, { reservations: resultatReservations.reservations, mouvements: resultatMouvements.mouvements, avis: resultatAvis.avis })
    }
    setReservations(resultatReservations.reservations)
    setMouvements(resultatMouvements.mouvements)
    setAvis(resultatAvis.avis)
    setErreur(resultatReservations.erreur || resultatMouvements.erreur)
    setChargement(false)
  }, [profil.id, cleMemoire])

  useEffect(() => {
    charger()
  }, [charger])

  useTempsReel('reservations', charger, `eleve_id=eq.${profil.id}`)
  useTempsReel('mouvements', charger, `eleve_id=eq.${profil.id}`)

  const tickets = reservations
    .filter((reservation) => estAVenir(reservation, aujourdhui))
    .sort((a, b) => a.menus.jour.localeCompare(b.menus.jour))
  const servis = reservations
    .filter((reservation) => reservation.statut === 'servie')
    .sort((a, b) => b.menus.jour.localeCompare(a.menus.jour))
  const historique = reservations.filter((reservation) => !estAVenir(reservation, aujourdhui) && reservation.statut !== 'servie')
  const repasANoter = servis.filter((reservation) => !avis[reservation.menu_id])
  const aNoter = repasANoter.length

  // absence = true : après la veille 18 h, on prévient la cantine et on récupère la moitié
  function ouvrirAnnulation(reservation, absence) {
    setEnAbsence(absence)
    setAAnnuler(reservation)
  }

  async function confirmerAnnulation() {
    setAnnulationEnCours(true)
    const resultat = enAbsence
      ? await signalerAbsence(aAnnuler.id)
      : { erreur: await annulerReservation(aAnnuler.id), rendu: aAnnuler.montant }
    setAnnulationEnCours(false)
    setAAnnuler(null)

    if (resultat.erreur) {
      afficherToast(resultat.erreur, 'erreur')
      return
    }
    afficherToast(
      t(enAbsence ? (RESTAURANT_PERSONNEL ? 'Le restaurant est prévenu : {montant} remis sur ton solde.' : 'La cantine est prévenue : {montant} remis sur ton solde.') : 'Repas annulé : {montant} remis sur ton solde.', {
        montant: formaterMontant(resultat.rendu),
      }),
    )
    charger()
  }

  // Fonction stable : le plein écran garde l'écran allumé tant qu'il est ouvert
  const fermerCodeComptoir = useCallback(() => setTicketMontre(null), [])

  const nombreRepas = Math.floor(profil.solde / prixRepas)
  const mouvementsAffiches = tousLesMouvements ? mouvements : mouvements.slice(0, MOUVEMENTS_VISIBLES)

  return (
    <section className="pile mes-repas">
      <div className="pile mes-repas-cote">
        <div className="mes-repas-titre">
          <h1>{t('Mes repas')}</h1>
          {!SOLDE_EN_LIGNE && (
            <button type="button" className="btn-recharger" onClick={onRecharger}>
              {t('+ Recharger')}
            </button>
          )}
        </div>

        {SOLDE_EN_LIGNE && (
        <div className="solde-ligne">
          <Icone nom="portefeuille" className="icone-safran" />
          <p className="solde-ligne-texte">
            <strong><ChiffreAnime valeur={profil.solde} formater={formaterMontant} /></strong>
            <span className="mention">{t('{nombre} repas à {prix}', { nombre: nombreRepas, prix: formaterMontant(prixRepas) })}</span>
          </p>
          <button type="button" className="btn-recharger" onClick={onRecharger}>
            <Icone nom="telephone" />
            {t('Recharger')}
          </button>
        </div>
        )}

        <div className="segment" role="tablist" aria-label={t('Mes repas')}>
          <button type="button" role="tab" aria-selected={vue === 'tickets'} className={vue === 'tickets' ? 'segment-option actif' : 'segment-option'} onClick={() => setVue('tickets')}>
            {tickets.length > 0 ? t('À venir · {nombre}', { nombre: tickets.length }) : t('À venir')}
          </button>
          <button type="button" role="tab" aria-selected={vue === 'passes'} className={vue === 'passes' ? 'segment-option actif' : 'segment-option'} onClick={() => setVue('passes')}>
            {aNoter > 0 ? t('Passés · {nombre} à noter', { nombre: aNoter }) : t('Passés')}
          </button>
        </div>
      </div>

      <div className="pile mes-repas-liste">
        {chargement && (
          <div className="chargement" aria-label={t('Chargement de tes repas…')}>
            <div className="squelette squelette-ticket" />
            <div className="squelette" />
          </div>
        )}

        {!chargement && erreur && (
          <div className="alerte alerte-erreur" role="alert">
            <Icone nom="alerte" />
            <div>
              <strong>{t('Impossible de charger tes repas')}</strong>
              <p>{erreur}</p>
            </div>
          </div>
        )}

        {/* Sur ordinateur (Maison et Palace), les deux vues s'affichent côte à côte : la vue cachée n'est masquée que par le style */}
        <div className={vue === 'tickets' ? 'pile mes-repas-vue' : 'pile mes-repas-vue mes-repas-masque'}>
          <h2 className="mes-repas-sous-titre">{t('À venir')}</h2>
          {!chargement && !erreur && tickets.length === 0 && (
            <Vide
              icone="a-table"
              titre={t('Aucun repas réservé.')}
              texte={t('Choisis un plat dans la semaine : ton ticket apparaîtra ici.')}
              libelleBouton={t('Voir la semaine')}
              onAction={onVoirMenu}
            />
          )}

          {!chargement && tickets.map((reservation) => (
            <div key={reservation.id} className="ticket-bloc">
              <TicketCompact reservation={reservation} onMontrer={setTicketMontre} />
              {!reservationFermee(reservation.menus.jour) && (
                <button type="button" className="btn btn-discret" onClick={() => ouvrirAnnulation(reservation, false)}>
                  {t('Annuler · récupérer {montant}', { montant: formaterMontant(reservation.montant) })}
                </button>
              )}
              {absencePossible(reservation.menus.jour) && (
                <button type="button" className="btn btn-discret" onClick={() => ouvrirAnnulation(reservation, true)}>
                  {t('Je ne viendrai pas · récupérer {montant}', { montant: formaterMontant(Math.floor(reservation.montant / 2)) })}
                </button>
              )}
              {reservationFermee(reservation.menus.jour) && !absencePossible(reservation.menus.jour) && (
                <p className="mention centre">{t('La cuisine prépare ton assiette. Un repas pas retiré n’est pas remboursé.')}</p>
              )}
            </div>
          ))}

          {/* Le dernier repas servi pas encore noté : on le note sans changer de vue */}
          {!chargement && repasANoter.length > 0 && (
            <div className="pile-serree mes-repas-a-noter">
              <span className="surtitre">{t('{jour} · à noter', { jour: formaterDateCourte(repasANoter[0].menus.jour) })}</span>
              <NoterRepas reservation={repasANoter[0]} avisExistant={null} onEnvoye={charger} afficherToast={afficherToast} />
            </div>
          )}
        </div>

        <div className={vue === 'passes' ? 'pile mes-repas-vue' : 'pile mes-repas-vue mes-repas-masque'}>
          <h2 className="mes-repas-sous-titre">{t('Passés')}</h2>
          {!chargement && !erreur && servis.length === 0 && historique.length === 0 && (
            <Vide
              icone="recu"
              titre={t('Pas encore de repas passé')}
              texte={t('Après ton premier repas, tu pourras le noter ici.')}
              libelleBouton={t('Voir la semaine')}
              onAction={onVoirMenu}
            />
          )}

          {!chargement && servis.length > 0 && (
            <ul className="liste-avis">
              {servis.map((reservation) => (
                <li key={reservation.id}>
                  <NoterRepas
                    reservation={reservation}
                    avisExistant={avis[reservation.menu_id]}
                    onEnvoye={charger}
                    afficherToast={afficherToast}
                  />
                </li>
              ))}
            </ul>
          )}

          {!chargement && historique.length > 0 && (
            <ul className="carte liste-repas">
              {historique.map((reservation) => {
                const statut = statutAffiche(reservation)
                return (
                  <li key={reservation.id} className="carte-ligne">
                    <div>
                      <p className="nom-plat nom-plat-ligne">{reservation.menus.plat}</p>
                      <p className="mention">{formaterDate(reservation.menus.jour)}</p>
                    </div>
                    <span className={statut.classe}>{statut.libelle}</span>
                  </li>
                )
              })}
            </ul>
          )}

          {!chargement && !erreur && mouvements.length > 0 && (
            <>
              <div className="titre-section">
                <h2>{t('Tes mouvements')}</h2>
              </div>
              <ListeMouvements mouvements={mouvementsAffiches} />
              {mouvements.length > MOUVEMENTS_VISIBLES && (
                <button type="button" className="btn btn-discret" onClick={() => setTousLesMouvements(!tousLesMouvements)}>
                  {tousLesMouvements ? t('Voir moins') : t('Voir les {nombre} mouvements', { nombre: mouvements.length })}
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {aAnnuler && (
        <div className="voile">
          <div className="fenetre-bas fenetre-centre" role="alertdialog" aria-modal="true" aria-labelledby="titre-annulation">
            <h2 id="titre-annulation">{enAbsence ? t('Tu ne viendras pas\u00A0?') : t('Annuler ton repas\u00A0?')}</h2>
            <p className="aide">
              {aAnnuler.menus.plat}, {formaterDate(aAnnuler.menus.jour)}.{' '}
              {enAbsence
                ? t('La cuisine a déjà commandé ta portion : tu récupères {montant}, la moitié du repas.', { montant: formaterMontant(Math.floor(aAnnuler.montant / 2)) })
                : t('Tu récupères {montant} tout de suite.', { montant: formaterMontant(aAnnuler.montant) })}
            </p>
            <button type="button" className="btn btn-secondaire" onClick={() => setAAnnuler(null)} disabled={annulationEnCours}>
              {t('Garder mon repas')}
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmerAnnulation} disabled={annulationEnCours}>
              {annulationEnCours ? t('Envoi…') : enAbsence ? t(RESTAURANT_PERSONNEL ? 'Oui, prévenir le restaurant' : 'Oui, prévenir la cantine') : t('Oui, annuler')}
            </button>
          </div>
        </div>
      )}
      {ticketMontre && (
        <CodeComptoir reservation={ticketMontre} prenom={prenomAffiche(profil.nom)} onFermer={fermerCodeComptoir} />
      )}
    </section>
  )
}
