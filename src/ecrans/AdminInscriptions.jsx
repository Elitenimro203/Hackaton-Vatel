// Bloc admin « Qui peut s'inscrire » : inscription contrôlée, ajout à la main et import CSV côte à côte sur PC, inscrits et comptes hors liste en lignes pleine largeur (action à droite).
import { useCallback, useEffect, useState } from 'react'
import {
  chargerInscrits,
  chargerPointInscriptions,
  enregistrerInscrits,
  preparerImportInscrits,
  reglerInscriptionControlee,
  retirerInscrit,
  telechargerModeleInscrits,
} from '../lib/inscrits'
import { formaterNombre, libelleTypeUsager } from '../lib/formatage'
import { RESTAURANT_PERSONNEL } from '../lib/etablissement'
import Icone from '../composants/Icone'
import ChampFichier from '../composants/ChampFichier'
import '../file-attente-admin.css'
import '../recharge.css'

// Au restaurant du personnel, tout le monde a le tarif employé
const TARIF_PAR_DEFAUT = RESTAURANT_PERSONNEL ? 'employe' : 'eleve'
const TAILLE_MAX = 2 * 1024 * 1024
const DELAI_RECHERCHE = 300

export default function AdminInscriptions({ afficherToast }) {
  const [point, setPoint] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [reglageEnCours, setReglageEnCours] = useState(false)
  const [lignesImport, setLignesImport] = useState([])
  const [nomFichier, setNomFichier] = useState('')
  const [erreurImport, setErreurImport] = useState(null)
  const [rejetes, setRejetes] = useState([])
  const [importEnCours, setImportEnCours] = useState(false)
  const [nouvel, setNouvel] = useState({ email: '', nom: '', type_usager: TARIF_PAR_DEFAUT })
  const [ajoutEnCours, setAjoutEnCours] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [inscrits, setInscrits] = useState(null)
  const [retraitEnCours, setRetraitEnCours] = useState(null)
  const [erreurAjout, setErreurAjout] = useState(null)
  const [ajoutHorsListe, setAjoutHorsListe] = useState(null)

  const recharger = useCallback(async () => {
    const resultat = await chargerPointInscriptions()
    setErreur(resultat.erreur || null)
    if (!resultat.erreur) setPoint(resultat)
  }, [])

  const chercher = useCallback(async (texte) => {
    const resultat = await chargerInscrits(texte)
    setInscrits(resultat.inscrits)
  }, [])

  useEffect(() => {
    recharger()
  }, [recharger])

  // Liste rechargée 300 ms après la dernière lettre tapée
  useEffect(() => {
    const minuterie = setTimeout(() => chercher(recherche), DELAI_RECHERCHE)
    return () => clearTimeout(minuterie)
  }, [recherche, chercher])

  async function basculerControle() {
    setReglageEnCours(true)
    const message = await reglerInscriptionControlee(!point.controlee)
    setReglageEnCours(false)
    if (message) {
      afficherToast(message, 'erreur')
      return
    }
    afficherToast(point.controlee ? 'Inscription ouverte à tous.' : 'Inscription réservée à la liste.')
    recharger()
  }

  async function choisirFichier(evenement) {
    const fichier = evenement.target.files?.[0]
    setLignesImport([])
    setRejetes([])
    setErreurImport(null)
    setNomFichier('')
    if (!fichier) return
    if (fichier.size > TAILLE_MAX) {
      setErreurImport('Fichier trop gros (2 Mo au plus).')
      return
    }
    const resultat = preparerImportInscrits(await fichier.text())
    setNomFichier(fichier.name)
    setLignesImport(resultat.lignes)
    setErreurImport(resultat.erreur)
  }

  async function envoyer(lignes, surReussite) {
    const resultat = await enregistrerInscrits(lignes)
    if (resultat.erreur) {
      afficherToast(resultat.erreur, 'erreur')
      return false
    }
    const rejet = resultat.rejetes.length
    const corriges = resultat.tarifs_corriges ? ` · ${resultat.tarifs_corriges} tarif(s) corrigé(s)` : ''
    afficherToast(
      `${formaterNombre(resultat.enregistres)} inscrit(s) enregistré(s)${rejet ? ` · ${rejet} ligne(s) rejetée(s)` : ''}${corriges}`,
      resultat.enregistres > 0 ? 'succes' : 'erreur',
    )
    setRejetes(resultat.rejetes)
    surReussite()
    recharger()
    chercher(recherche)
    return true
  }

  async function importer() {
    setImportEnCours(true)
    await envoyer(lignesImport, () => {
      setLignesImport([])
      setNomFichier('')
    })
    setImportEnCours(false)
  }

  async function ajouter(evenement) {
    evenement.preventDefault()
    const email = nouvel.email.trim()
    setErreurAjout(/^\S+@\S+\.\S+$/.test(email) ? null : 'Écrivez une adresse e-mail valide.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return
    setAjoutEnCours(true)
    await envoyer([nouvel], () => setNouvel({ email: '', nom: '', type_usager: nouvel.type_usager }))
    setAjoutEnCours(false)
  }

  // Un compte hors liste passe sur la liste avec son tarif actuel (on peut le retirer ensuite)
  async function ajouterCompteHorsListe(compte) {
    setAjoutHorsListe(compte.email)
    await envoyer([{ email: compte.email, nom: compte.nom || '', type_usager: compte.type_usager }], () => {})
    setAjoutHorsListe(null)
  }

  async function retirer(email) {
    setRetraitEnCours(email)
    const message = await retirerInscrit(email)
    setRetraitEnCours(null)
    if (message) {
      afficherToast(message, 'erreur')
      return
    }
    afficherToast('Retiré de la liste. Le compte existant reste ouvert.')
    recharger()
    chercher(recherche)
  }

  if (erreur) {
    return (
      <section className="carte pile" aria-labelledby="titre-inscriptions">
        <h2 id="titre-inscriptions" className="titre-pilotage">Qui peut s’inscrire.</h2>
        <div className="alerte alerte-erreur" role="alert">{erreur}</div>
        <button type="button" className="btn btn-secondaire" onClick={recharger}>Réessayer</button>
      </section>
    )
  }

  return (
    <section className="carte pile inscriptions" aria-labelledby="titre-inscriptions">
      <div className="inscriptions-entete">
        <div className="pile-serree">
          <h2 id="titre-inscriptions" className="titre-pilotage">Qui peut s’inscrire.</h2>
          <p className="aide">
            {RESTAURANT_PERSONNEL
              ? 'Importez la liste des RH : seuls ces e-mails pourront créer un compte collaborateur.'
              : 'Importez la liste de la scolarité et des RH : seuls ces e-mails pourront créer un compte élève ou employé, au bon tarif. Les parents restent libres de s’inscrire.'}
          </p>
        </div>

        {!point ? (
          <div className="chargement" aria-label="Chargement…">
            <div className="squelette squelette-ligne" />
          </div>
        ) : (
          <div className="inscriptions-reglage">
            <button
              type="button"
              role="switch"
              aria-checked={point.controlee}
              className={point.controlee ? 'interrupteur actif' : 'interrupteur'}
              onClick={basculerControle}
              disabled={reglageEnCours}
            >
              <span className="interrupteur-bouton" aria-hidden="true" />
              <span>{reglageEnCours ? 'Enregistrement…' : point.controlee ? 'Inscription réservée à la liste' : 'Inscription ouverte à tous'}</span>
            </button>
            <p className="mention">
              {formaterNombre(point.inscrits)} inscrit(s) sur la liste
              {point.nombre_hors_liste > 0 && ` · ${formaterNombre(point.nombre_hors_liste)} compte(s) hors liste`}
            </p>
          </div>
        )}
      </div>

      <div className="inscriptions-outils">
        <form className="bloc-outil" onSubmit={ajouter} noValidate>
          <h3 className="bloc-outil-titre">Ajouter une personne</h3>
          <div className="grille-ajout">
            <div className="champ">
              <label htmlFor="inscrit-email">E-mail</label>
              <input
                id="inscrit-email"
                type="email"
                placeholder="awa.kone@exemple.ci"
                value={nouvel.email}
                onChange={(e) => setNouvel({ ...nouvel, email: e.target.value })}
                disabled={ajoutEnCours}
                required
              />
            </div>
            <div className="champ">
              <label htmlFor="inscrit-nom">Prénom et nom</label>
              <input
                id="inscrit-nom"
                type="text"
                placeholder="Awa Koné"
                value={nouvel.nom}
                onChange={(e) => setNouvel({ ...nouvel, nom: e.target.value })}
                disabled={ajoutEnCours}
              />
            </div>
            {!RESTAURANT_PERSONNEL && (
              <div className="champ">
                <label htmlFor="inscrit-type">Tarif</label>
                <select id="inscrit-type" value={nouvel.type_usager} onChange={(e) => setNouvel({ ...nouvel, type_usager: e.target.value })} disabled={ajoutEnCours}>
                  <option value="eleve">Élève</option>
                  <option value="employe">Employé</option>
                </select>
              </div>
            )}
          </div>
          {erreurAjout && <p className="mention mention-danger" role="alert">{erreurAjout}</p>}
          <button type="submit" className="btn" disabled={ajoutEnCours}>
            {ajoutEnCours ? 'Ajout…' : 'Ajouter à la liste'}
          </button>
        </form>

        <div className="bloc-outil">
          <h3 className="bloc-outil-titre">Importer la liste</h3>
          <ChampFichier
            id="fichier-inscrits"
            libelle="Fichier CSV : e-mail ; nom ; type"
            accept=".csv,text/csv"
            nomFichier={nomFichier}
            aide={erreurImport || (nomFichier ? `${formaterNombre(lignesImport.length)} ligne(s) prête(s)` : (RESTAURANT_PERSONNEL ? 'Colonne type facultative.' : 'Type : élève ou employé (élève si vide).'))}
            onChange={choisirFichier}
            disabled={importEnCours}
          />
          {lignesImport.length > 0 && !erreurImport && (
            <button type="button" className="btn btn-secondaire" onClick={importer} disabled={importEnCours}>
              {importEnCours ? 'Import…' : `Importer ${formaterNombre(lignesImport.length)} ligne(s)`}
            </button>
          )}
          <button type="button" className="btn btn-discret btn-petit lien-modele" onClick={telechargerModeleInscrits}>
            <span className="avec-icone">
              <Icone nom="telecharger" />
              Télécharger le modèle
            </span>
          </button>
          {rejetes.length > 0 && (
            <ul className="liste">
              {rejetes.slice(0, 20).map((rejet) => (
                <li key={rejet.ligne} className="mention mention-danger">Ligne {rejet.ligne} : {rejet.raison}</li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="inscriptions-liste">
        <div className="liste-entete">
          <h3 className="bloc-outil-titre">Sur la liste</h3>
          <div className="champ champ-recherche">
            <div className="champ-icone">
              <Icone nom="loupe" />
              <input
                id="recherche-inscrits"
                type="search"
                aria-label="Chercher dans la liste"
                placeholder="Chercher un nom ou un e-mail"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
              />
            </div>
          </div>
        </div>
        {inscrits === null && (
          <div className="chargement" aria-label="Chargement…">
            <div className="squelette squelette-ligne" />
          </div>
        )}
        {inscrits?.length === 0 && (
          <p className="vide-compact">
            <Icone nom="enfants" />
            {recherche ? 'Personne ne correspond à cette recherche.' : 'La liste est vide : ajoutez une personne ou importez le fichier de la scolarité.'}
          </p>
        )}
        {inscrits?.length > 0 && (
          <ul className="lignes-personnes">
            {inscrits.map((inscrit) => (
              <li key={inscrit.email} className="ligne-personne">
                <div className="ligne-personne-texte">
                  <p className="mouvement-motif">{inscrit.nom || 'Sans nom'}</p>
                  <p className="mention texte-coupe">{inscrit.email}</p>
                </div>
                <span className="badge badge-info">{libelleTypeUsager(inscrit.type_usager)}</span>
                <button
                  type="button"
                  className="btn btn-discret btn-petit"
                  onClick={() => retirer(inscrit.email)}
                  disabled={retraitEnCours === inscrit.email}
                >
                  {retraitEnCours === inscrit.email ? '…' : 'Retirer'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {point?.hors_liste.length > 0 && (
        <div className="inscriptions-liste">
          <div className="pile-serree">
            <h3 className="bloc-outil-titre">Comptes hors liste</h3>
            <p className="aide">Ils se sont inscrits avant le contrôle. Vérifiez-les et ajoutez-les à la liste avec le bon tarif.</p>
          </div>
          <ul className="lignes-personnes">
            {point.hors_liste.map((compte) => (
              <li key={compte.email} className="ligne-personne">
                <div className="ligne-personne-texte">
                  <p className="mouvement-motif">{compte.nom || 'Sans nom'}</p>
                  <p className="mention texte-coupe">{compte.email}</p>
                </div>
                <span className="badge badge-attention">{libelleTypeUsager(compte.type_usager)}</span>
                <button
                  type="button"
                  className="btn btn-secondaire btn-petit"
                  onClick={() => ajouterCompteHorsListe(compte)}
                  disabled={ajoutHorsListe === compte.email}
                >
                  {ajoutHorsListe === compte.email ? '…' : 'Ajouter à la liste'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
