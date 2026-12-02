// Fenêtre « Fournisseur » : crée ou modifie un fournisseur (nom, téléphone, jours de passage).
import { useState } from 'react'
import { enregistrerFournisseur } from '../lib/stocks'
import { useToucheEchap } from '../lib/useToucheEchap'
import Icone from './Icone'
import '../allergies.css'

// fournisseur : absent pour une création ; onEnregistre reçoit l'identifiant du fournisseur
export default function FenetreFournisseur({ fournisseur = null, afficherToast, onEnregistre, onFermer }) {
  const [nom, setNom] = useState(fournisseur?.nom || '')
  const [telephone, setTelephone] = useState(fournisseur?.telephone || '')
  const [passage, setPassage] = useState(fournisseur?.passage || '')
  const [erreur, setErreur] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  useToucheEchap(onFermer, !envoiEnCours)

  async function envoyer(evenement) {
    evenement.preventDefault()
    if (nom.trim().length < 2) {
      setErreur('Donnez le nom du fournisseur, par exemple « Marché de Treichville ».')
      return
    }
    setErreur(null)
    setEnvoiEnCours(true)
    const { erreur: erreurBase, resultat } = await enregistrerFournisseur({ id: fournisseur?.id ?? null, nom: nom.trim(), telephone, passage })
    setEnvoiEnCours(false)
    if (erreurBase) {
      setErreur(erreurBase)
      afficherToast(erreurBase, 'erreur')
      return
    }
    afficherToast(`${nom.trim()} enregistré.`)
    onEnregistre(resultat.id)
  }

  return (
    <div className="voile">
      <form className="fenetre-bas fenetre-centre pile" onSubmit={envoyer} noValidate aria-labelledby="titre-fournisseur" role="dialog" aria-modal="true">
        <div className="espace-entre">
          <span className="surtitre">{fournisseur ? 'Fournisseur' : 'Nouveau fournisseur'}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label="Fermer" disabled={envoiEnCours}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id="titre-fournisseur">{fournisseur ? fournisseur.nom : 'Qui vous livre ?'}</h2>

        <div className="champ">
          <label htmlFor="fournisseur-nom">Nom</label>
          <input id="fournisseur-nom" type="text" autoComplete="off" maxLength={80} value={nom} onChange={(evenement) => setNom(evenement.target.value)} autoFocus />
        </div>
        <div className="champ">
          <label htmlFor="fournisseur-telephone">Téléphone (facultatif)</label>
          <input id="fournisseur-telephone" type="tel" autoComplete="off" maxLength={30} value={telephone} onChange={(evenement) => setTelephone(evenement.target.value)} />
        </div>
        <div className="champ">
          <label htmlFor="fournisseur-passage">Jours de passage (facultatif)</label>
          <input id="fournisseur-passage" type="text" autoComplete="off" maxLength={80} placeholder="Lundi, mercredi, vendredi" value={passage} onChange={(evenement) => setPassage(evenement.target.value)} />
        </div>
        {erreur && <p className="champ-message texte-alerte" role="alert">{erreur}</p>}

        <button type="submit" className="btn" disabled={envoiEnCours}>
          {envoiEnCours ? 'Enregistrement…' : 'Enregistrer le fournisseur'}
        </button>
        <button type="button" className="btn btn-discret" onClick={onFermer} disabled={envoiEnCours}>
          Annuler
        </button>
      </form>
    </div>
  )
}
