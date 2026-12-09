// Carte « Comment c'était ? » de Mes repas : 3 visages (un toucher enregistre l'avis), puis des puces et un mot facultatif pour la cuisine.
import { useState } from 'react'
import { LONGUEUR_MAX_MOT, noterRepas } from '../lib/avis'
import { formaterJourMoisLong } from '../lib/formatage'
import PhotoPlat from './PhotoPlat'
import Icone from './Icone'
import '../avis.css'
import { t } from '../lib/langue'

// Les 3 visages gardent l'échelle de 1 à 5 de la base : Bof = 2, Bien = 4, Top = 5
const VISAGES = [
  { etoiles: 2, icone: 'visage-bof', libelle: 'Bof' },
  { etoiles: 4, icone: 'visage-bien', libelle: 'Bien' },
  { etoiles: 5, icone: 'visage-top', libelle: 'Top !' },
]

const PUCES_CONTENT = ['Le goût', 'Bien chaud', 'La quantité', 'Servi vite']
const PUCES_DECU = ['Trop salé', 'Pas assez', 'Froid', 'Trop d’attente']

// Un avis donné avec les anciennes étoiles s'affiche sur le visage le plus proche
function visageDeLaNote(etoiles) {
  if (!etoiles) return 0
  if (etoiles <= 2) return 2
  if (etoiles <= 4) return 4
  return 5
}

// Les puces cochées passent en tête du commentaire : « Le goût · Bien chaud. Un mot libre »
function composerCommentaire(puces, mot) {
  const debut = puces.length > 0 ? `${puces.join(' · ')}.` : ''
  return [debut, mot.trim()].filter(Boolean).join(' ').slice(0, LONGUEUR_MAX_MOT)
}

export default function NoterRepas({ reservation, avisExistant, onEnvoye, afficherToast }) {
  const { menus } = reservation
  const [etoiles, setEtoiles] = useState(visageDeLaNote(avisExistant?.etoiles))
  const [puces, setPuces] = useState([])
  const [mot, setMot] = useState(avisExistant ? avisExistant.commentaire : '')
  const [motOuvert, setMotOuvert] = useState(false)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const [detailEnvoye, setDetailEnvoye] = useState(false)
  const choixPuces = etoiles === 2 ? PUCES_DECU : PUCES_CONTENT

  async function enregistrer(note, commentaire) {
    setEnvoiEnCours(true)
    const erreur = await noterRepas(reservation.menu_id, note, commentaire)
    setEnvoiEnCours(false)
    if (erreur) afficherToast(erreur, 'erreur')
    return !erreur
  }

  // Le toucher sur un visage suffit : l'avis part tout de suite, les puces s'ouvrent ensuite
  async function choisirVisage(note) {
    if (envoiEnCours || note === etoiles) return
    const ancienne = etoiles
    setEtoiles(note)
    setPuces([])
    setDetailEnvoye(false)
    const reussi = await enregistrer(note, mot)
    if (!reussi) setEtoiles(ancienne)
    else afficherToast(t('Merci, la cuisine lit tout'))
  }

  function basculerPuce(puce) {
    setPuces((actuelles) => (actuelles.includes(puce) ? actuelles.filter((p) => p !== puce) : [...actuelles, puce]))
  }

  async function envoyerDetail(evenement) {
    evenement.preventDefault()
    const reussi = await enregistrer(etoiles, composerCommentaire(puces.map((puce) => t(puce)), mot))
    if (!reussi) return
    afficherToast(t('C’est noté pour la cuisine'))
    setDetailEnvoye(true)
    onEnvoye()
  }

  return (
    <form className="carte avis-carte" onSubmit={envoyerDetail}>
      <div className="avis-entete">
        <div className="avis-photo">
          <PhotoPlat adresse={menus.photo_url} nomPlat={menus.plat} />
        </div>
        <div className="avis-titre">
          <p className="nom-plat nom-plat-ligne">{menus.plat}</p>
          <p className="mention">{t('Servi · {jour}', { jour: formaterJourMoisLong(menus.jour) })}</p>
        </div>
      </div>

      <div className="champ">
        <span className="champ-libelle" id={`note-${reservation.id}`}>{t('Comment c’était ?')}</span>
        <div className="avis-visages" role="radiogroup" aria-labelledby={`note-${reservation.id}`}>
          {VISAGES.map((visage) => (
            <button
              key={visage.etoiles}
              type="button"
              role="radio"
              aria-checked={etoiles === visage.etoiles}
              className={etoiles === visage.etoiles ? 'avis-visage avis-visage-actif' : 'avis-visage'}
              onClick={() => choisirVisage(visage.etoiles)}
              disabled={envoiEnCours}
            >
              <Icone nom={visage.icone} className="avis-visage-icone" />
              {t(visage.libelle)}
            </button>
          ))}
        </div>
        {etoiles === 0 && <span className="mention">{t('Un toucher suffit. Ton avis aide la cuisine.')}</span>}
      </div>

      {etoiles > 0 && !detailEnvoye && (
        <>
          <div className="champ">
            <span className="champ-libelle" id={`puces-${reservation.id}`}>
              {etoiles === 2 ? t('Qu’est-ce qui n’allait pas ?') : t('Merci ! Qu’est-ce qui t’a plu ?')}
            </span>
            <div className="avis-puces" role="group" aria-labelledby={`puces-${reservation.id}`}>
              {choixPuces.map((puce) => (
                <button
                  key={puce}
                  type="button"
                  aria-pressed={puces.includes(puce)}
                  className={puces.includes(puce) ? 'avis-puce avis-puce-active' : 'avis-puce'}
                  onClick={() => basculerPuce(puce)}
                  disabled={envoiEnCours}
                >
                  {t(puce)}
                </button>
              ))}
              {!motOuvert && (
                <button type="button" className="avis-puce" onClick={() => setMotOuvert(true)} disabled={envoiEnCours}>
                  {t('Autre chose…')}
                </button>
              )}
            </div>
          </div>

          {motOuvert && (
            <div className="champ">
              <label htmlFor={`mot-${reservation.id}`}>{t('Un mot pour la cuisine ? (facultatif)')}</label>
              <textarea
                id={`mot-${reservation.id}`}
                className="avis-mot"
                rows={3}
                maxLength={LONGUEUR_MAX_MOT}
                value={mot}
                onChange={(evenement) => setMot(evenement.target.value)}
                placeholder={t('Ce que tu as aimé, ce qui peut changer…')}
                disabled={envoiEnCours}
              />
              <span className="mention avis-compteur">
                {mot.length} / {LONGUEUR_MAX_MOT}
              </span>
            </div>
          )}

          {(puces.length > 0 || motOuvert) && (
            <button type="submit" className="btn btn-secondaire" disabled={envoiEnCours}>
              {envoiEnCours ? t('Envoi…') : t('Envoyer à la cuisine')}
            </button>
          )}
        </>
      )}
    </form>
  )
}
