// Racine de l'appli : écoute la session, charge le profil et affiche l'écran du rôle connecté.
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { chargerProfil, ecouterRecuperation, ecouterSession, ouvertDepuisLienRecuperation, seDeconnecter } from './lib/authentification'
import { useTempsReel } from './lib/useTempsReel'
import { useToast } from './composants/useToast'
import { imposerFrancais, t, useLangue } from './lib/langue'
import EnTete from './composants/EnTete'
import BandeauHorsLigne from './composants/BandeauHorsLigne'
import SuiviPaiement from './composants/SuiviPaiement'
import { oublierTransactionDeRetour, transactionDeRetour } from './lib/paiements'
import Accueil from './ecrans/Accueil'
import Inscription from './ecrans/Inscription'
import NouveauMotDePasse from './ecrans/NouveauMotDePasse'

// Chaque rôle est chargé à la demande : un élève ne télécharge ni les graphiques ni les écrans admin
const IMPORTS_PAR_ROLE = {
  eleve: () => import('./ecrans/Eleve'),
  parent: () => import('./ecrans/Parent'),
  admin: () => import('./ecrans/Admin'),
  cantine: () => import('./ecrans/Cantine'),
}
const Eleve = lazy(IMPORTS_PAR_ROLE.eleve)
const Parent = lazy(IMPORTS_PAR_ROLE.parent)
const Admin = lazy(IMPORTS_PAR_ROLE.admin)
const Cantine = lazy(IMPORTS_PAR_ROLE.cantine)

// Pendant que l'utilisateur tape son mot de passe (ou que son profil se charge), on télécharge déjà les écrans
function prechargerEcrans() {
  const lancer = () => Object.values(IMPORTS_PAR_ROLE).forEach((importer) => importer())
  if ('requestIdleCallback' in window) window.requestIdleCallback(lancer, { timeout: 2000 })
  else setTimeout(lancer, 1000)
}

const ECRANS_PAR_ROLE = { eleve: Eleve, parent: Parent, admin: Admin, cantine: Cantine }

function Squelette() {
  return (
    <div className="chargement" aria-label={t('Chargement…')}>
      <div className="squelette squelette-photo" />
      <div className="squelette squelette-ligne" />
      <div className="squelette" />
    </div>
  )
}

function EcranChargement() {
  return (
    <main className="page">
      <Squelette />
    </main>
  )
}

export default function App() {
  const { toast, afficherToast } = useToast()
  useLangue()
  const [session, setSession] = useState(undefined)
  const [profil, setProfil] = useState(null)
  const [erreurProfil, setErreurProfil] = useState(null)
  const [afficherInscription, setAfficherInscription] = useState(false)
  const [recuperationMotDePasse, setRecuperationMotDePasse] = useState(ouvertDepuisLienRecuperation)
  // Retour de la page de paiement Mobile Money (?paiement=…) : on suit le paiement en haut de l'écran
  const [transactionRetour, setTransactionRetour] = useState(transactionDeRetour)

  const idUtilisateur = session?.user?.id ?? null

  useEffect(() => ecouterSession(setSession), [])
  useEffect(prechargerEcrans, [])
  useEffect(() => ecouterRecuperation(() => setRecuperationMotDePasse(true)), [])

  const rechargerProfil = useCallback(async () => {
    if (!idUtilisateur) return
    const resultat = await chargerProfil(idUtilisateur)
    setProfil(resultat.profil)
    setErreurProfil(resultat.erreur || (resultat.profil ? null : t('Profil introuvable pour ce compte.')))
  }, [idUtilisateur])

  useEffect(() => {
    setProfil(null)
    setErreurProfil(null)
    setAfficherInscription(false)
    rechargerProfil()
  }, [rechargerProfil])

  // Le solde et le rôle se mettent à jour tout seuls quand la ligne du profil change
  useTempsReel(idUtilisateur ? 'profiles' : null, rechargerProfil, idUtilisateur ? `id=eq.${idUtilisateur}` : null)

  function fermerSuiviPaiement() {
    oublierTransactionDeRetour()
    setTransactionRetour(null)
  }

  if (session === undefined) return <EcranChargement />

  if (!session) {
    imposerFrancais(false)
    return (
      <>
        {afficherInscription ? (
          <Inscription onRetour={() => setAfficherInscription(false)} afficherToast={afficherToast} />
        ) : (
          <Accueil onCreerCompte={() => setAfficherInscription(true)} afficherToast={afficherToast} />
        )}
        {toast}
      </>
    )
  }

  // Arrivé par le lien « mot de passe oublié » : on choisit d'abord un nouveau mot de passe
  if (recuperationMotDePasse) {
    return (
      <>
        <NouveauMotDePasse afficherToast={afficherToast} onTermine={() => setRecuperationMotDePasse(false)} />
        {toast}
      </>
    )
  }

  if (erreurProfil) {
    return (
      <main className="page">
        <EnTete />
        <div className="alerte alerte-erreur" role="alert">
          <strong>{t('Impossible de charger ton profil')}</strong>
          <p>{erreurProfil}</p>
        </div>
        <button type="button" className="btn btn-secondaire" onClick={rechargerProfil}>
          {t('Réessayer')}
        </button>
        <button type="button" className="btn btn-danger" onClick={seDeconnecter}>
          {t('Se déconnecter')}
        </button>
      </main>
    )
  }

  if (!profil) return <EcranChargement />

  imposerFrancais(profil.role === 'admin' || profil.role === 'cantine')

  const EcranRole = ECRANS_PAR_ROLE[profil.role]

  // L'admin a sa barre latérale sur PC ; élève, parent et cantine passent en mise en page large dès 1024 px (onglets en haut)
  return (
    <main className={profil.role === 'admin' ? 'page-admin' : 'page page-large'}>
      <BandeauHorsLigne />
      <EnTete profil={profil} afficherToast={afficherToast} />
      {transactionRetour && (profil.role === 'eleve' || profil.role === 'parent') && (
        <SuiviPaiement
          transactionId={transactionRetour}
          pourParent={profil.role === 'parent'}
          afficherToast={afficherToast}
          onFermer={fermerSuiviPaiement}
        />
      )}
      {EcranRole ? (
        <Suspense fallback={<Squelette />}>
          <EcranRole profil={profil} afficherToast={afficherToast} onProfilModifie={rechargerProfil} />
        </Suspense>
      ) : (
        <div className="alerte alerte-erreur" role="alert">
          <strong>Rôle inconnu</strong>
          <p>Ce compte n’a pas encore de rôle valide. Contacte l’administrateur de la cantine.</p>
        </div>
      )}
      {toast}
    </main>
  )
}
