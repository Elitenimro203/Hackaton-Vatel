// Bloc admin « Qui peut s'inscrire » : inscription contrôlée, import de la liste (CSV), ajout à la main, inscrits et comptes hors liste.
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
import { formaterNombre } from '../lib/formatage'
import Vide from '../composants/Vide'
import Icone from '../composants/Icone'
import ChampFichier from '../composants/ChampFichier'
import '../file-attente-admin.css'
import '../recharge.css'

const TAILLE_MAX = 2 * 1024 * 1024
const DELAI_RECHERCHE = 300

function libelleType(type) {
  return type === 'employe' ? 'Employé' : 'Élève'
}

export default function AdminInscriptions({ afficherToast }) {
  const [point, setPoint] = useState(null)
  const [erreur, setErreur] = useState(null)
  const [reglageEnCours, setReglageEnCours] = useState(false)
  const [lignesImport, setLignesImport] = useState([])
  const [nomFichier, setNomFichier] = useState('')
  const [erreurImport, setErreurImport] = useState(null)
  const [rejetes, setRejetes] = useState([])
  const [importEnCours, setImportEnCours] = useState(false)
  const [nouvel, setNouvel] = useState({ email: '', nom: '', type_usager: 'eleve' })
  const [ajoutEnCours, setAjoutEnCours] = useState(false)
  const [recherche, setRecherche] = useState('')
  const [inscrits, setInscrits] = useState(null)
  const [retraitEnCours, setRetraitEnCours] = useState(null)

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
    setAjoutEnCours(true)
    await envoyer([nouvel], () => setNouvel({ email: '', nom: '', type_usager: nouvel.type_usager }))
    setAjoutEnCours(false)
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
    <section className="carte pile" aria-labelledby="titre-inscriptions">
      <h2 id="titre-inscriptions" className="titre-pilotage">Qui peut s’inscrire.</h2>
      <p className="aide">
        Importez la liste de la scolarité et des RH : seuls ces e-mails pourront créer un compte élève ou employé, au bon tarif.
        Les parents restent libres de s’inscrire.
      </p>

      {!point ? (
        <div className="chargement" aria-label="Chargement…">
          <div className="squelette squelette-ligne" />
        </div>
      ) : (
        <>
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
            {point.nombre_hors_liste > 0 && ` · ${formaterNombre(point.nombre_hors_liste)} compte(s) élève ou employé hors liste`}
          </p>
        </>
      )}

      <div className="pile-serree">
        <ChampFichier
          id="fichier-inscrits"
          libelle="Importer la liste (CSV : e-mail ; nom ; type)"
          accept=".csv,text/csv"
          nomFichier={nomFichier}
          aide={erreurImport || (nomFichier ? `${formaterNombre(lignesImport.length)} ligne(s) prête(s)` : 'Type : élève ou employé (élève si vide).')}
          onChange={choisirFichier}
          disabled={importEnCours}
        />
        {lignesImport.length > 0 && !erreurImport && (
          <button type="button" className="btn" onClick={importer} disabled={importEnCours}>
            {importEnCours ? 'Import…' : `Importer ${formaterNombre(lignesImport.length)} ligne(s)`}
          </button>
        )}
        <button type="button" className="btn btn-discret btn-petit" onClick={telechargerModeleInscrits}>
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

      <form className="pile-serree" onSubmit={ajouter}>
        <div className="grille-formulaire">
        <div className="champ">
          <label htmlFor="inscrit-email">Ajouter une personne</label>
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
          <input id="inscrit-nom" type="text" value={nouvel.nom} onChange={(e) => setNouvel({ ...nouvel, nom: e.target.value })} disabled={ajoutEnCours} />
        </div>
        <div className="champ">
          <label htmlFor="inscrit-type">Tarif</label>
          <select id="inscrit-type" value={nouvel.type_usager} onChange={(e) => setNouvel({ ...nouvel, type_usager: e.target.value })} disabled={ajoutEnCours}>
            <option value="eleve">Élève</option>
            <option value="employe">Employé</option>
          </select>
        </div>
        </div>
        <button type="submit" className="btn btn-secondaire" disabled={ajoutEnCours || !nouvel.email.includes('@')}>
          {ajoutEnCours ? 'Ajout…' : 'Ajouter à la liste'}
        </button>
      </form>

      <div className="pile-serree">
        <div className="champ">
          <label htmlFor="recherche-inscrits">Chercher dans la liste</label>
          <input id="recherche-inscrits" type="search" placeholder="Nom ou e-mail" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
        </div>
        {inscrits === null && (
          <div className="chargement" aria-label="Chargement…">
            <div className="squelette squelette-ligne" />
          </div>
        )}
        {inscrits?.length === 0 && (
          <Vide icone="enfants" titre={recherche ? 'Personne ne correspond' : 'La liste est vide'} texte="Importez le fichier de la scolarité ou ajoutez une personne." />
        )}
        {inscrits?.length > 0 && (
          <ul className="liste-repas liste-personnes">
            {inscrits.map((inscrit) => (
              <li key={inscrit.email} className="carte-ligne">
                <div>
                  <p className="mouvement-motif">{inscrit.nom || 'Sans nom'}</p>
                  <p className="mention texte-coupe">{inscrit.email}</p>
                  <span className="badge badge-info">{libelleType(inscrit.type_usager)}</span>
                </div>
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
        <div className="pile-serree">
          <h3 className="surtitre">Comptes hors liste</h3>
          <p className="aide">Ils se sont inscrits avant le contrôle. Vérifiez-les et ajoutez-les à la liste avec le bon tarif.</p>
          <ul className="liste-repas liste-personnes">
            {point.hors_liste.map((compte) => (
              <li key={compte.email} className="carte-ligne">
                <div>
                  <p className="mouvement-motif">{compte.nom || 'Sans nom'}</p>
                  <p className="mention texte-coupe">{compte.email}</p>
                </div>
                <span className="badge badge-attention">{libelleType(compte.type_usager)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
