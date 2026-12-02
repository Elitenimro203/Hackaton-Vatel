// Espace admin : onglets Pilotage (tableau de bord et crédit des comptes), Service (commandes du jour au comptoir), Menus, File d'attente, Stocks, Insights (sur PC : barre du haut en Appétit, barre latérale en Maison et Palace ; onglets en bas sur téléphone).
import { lazy, Suspense, useState } from 'react'
import { seDeconnecter } from '../lib/authentification'
import { dateDuJour, formaterDateAvecAnnee } from '../lib/formatage'
import BarreOnglets from '../composants/BarreOnglets'
import Icone from '../composants/Icone'
import { NOM_ETABLISSEMENT, RESTAURANT_PERSONNEL, SERVICE, THEME, serviceEnCours } from '../lib/etablissement'
import Logo from '../composants/Logo'
import { t } from '../lib/langue'

// Chaque onglet est chargé quand on l'ouvre (les graphiques ne pèsent que sur Pilotage, File et Insights)
const AdminMenus = lazy(() => import('./AdminMenus'))
const AdminCommandes = lazy(() => import('./AdminCommandes'))
const AdminPilotage = lazy(() => import('./AdminPilotage'))
const FileAttente = lazy(() => import('./admin/FileAttente'))
const Stocks = lazy(() => import('./admin/Stocks'))
const Insights = lazy(() => import('./admin/Insights'))

const ONGLETS = [
  { id: 'pilotage', icone: 'pilotage', libelle: 'Pilotage' },
  { id: 'commandes', icone: 'service', libelle: 'Service' },
  { id: 'menus', icone: 'calendrier', libelle: 'Menus' },
  { id: 'file', icone: 'chronometre', libelle: 'File' },
  { id: 'stocks', icone: 'stocks', libelle: 'Stocks' },
  { id: 'insights', icone: 'avis', libelle: 'Insights' },
]

// Appétit (maquette v2) : sur PC, logo, onglets en pilules et compte Direction tiennent sur une seule barre en haut
const BARRE_HAUT = THEME === 'appetit'

export default function Admin({ afficherToast }) {
  const [ongletActif, setOngletActif] = useState('pilotage')
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false)
  const [compteOuvert, setCompteOuvert] = useState(false)

  function choisirOnglet(idOnglet) {
    setOngletActif(idOnglet)
    setCompteOuvert(false)
    window.scrollTo(0, 0)
  }

  async function deconnecter() {
    setDeconnexionEnCours(true)
    const erreur = await seDeconnecter()
    if (erreur) {
      afficherToast(erreur, 'erreur')
      setDeconnexionEnCours(false)
    }
  }

  const etatService = serviceEnCours() ? (
    <span className="badge badge-succes">{t('Service en cours')}</span>
  ) : (
    <span className="badge badge-neutre">{t('Hors service')}</span>
  )
  const boutonDeconnexion = (
    <button type="button" className="btn btn-secondaire btn-plein" onClick={deconnecter} disabled={deconnexionEnCours}>
      {deconnexionEnCours ? t('Déconnexion…') : t('Se déconnecter')}
    </button>
  )

  return (
    <div className={BARRE_HAUT ? 'admin admin-avec-barre-haut' : 'admin'}>
      {BARRE_HAUT ? (
        <header className="admin-barre-haut">
          <div className="admin-barre-haut-marque">
            <Logo />
            <span className="surtitre">{NOM_ETABLISSEMENT}</span>
          </div>
          <nav className="admin-onglets-haut" aria-label="Navigation admin">
            {ONGLETS.map((onglet) => (
              <button
                key={onglet.id}
                type="button"
                className={onglet.id === ongletActif ? 'onglet-haut actif' : 'onglet-haut'}
                aria-current={onglet.id === ongletActif ? 'page' : undefined}
                onClick={() => choisirOnglet(onglet.id)}
              >
                {t(onglet.libelle)}
              </button>
            ))}
          </nav>
          <div className="admin-compte">
            <button
              type="button"
              className="admin-compte-bouton"
              aria-expanded={compteOuvert}
              onClick={() => setCompteOuvert(!compteOuvert)}
            >
              <span className="entete-avatar" aria-hidden="true">AD</span>
              {t('Direction')}
            </button>
            {compteOuvert && (
              <div className="carte admin-compte-menu">
                <span>{t('Service')} · {SERVICE.debut} h – {SERVICE.fin} h</span>
                {etatService}
                {boutonDeconnexion}
              </div>
            )}
          </div>
        </header>
      ) : (
      <aside className="barre-laterale">
        <Logo surtitre={t(RESTAURANT_PERSONNEL ? 'L’atelier du restaurant' : 'L’atelier de la cantine')} />
        <nav className="menu-lateral" aria-label="Navigation admin">
          {ONGLETS.map((onglet) => (
            <button
              key={onglet.id}
              type="button"
              className={onglet.id === ongletActif ? 'lien-lateral actif' : 'lien-lateral'}
              aria-current={onglet.id === ongletActif ? 'page' : undefined}
              onClick={() => choisirOnglet(onglet.id)}
            >
              <Icone nom={onglet.icone} className="lien-lateral-icone" />
              {t(onglet.libelle)}
            </button>
          ))}
        </nav>
        <div className="barre-laterale-pied">
          <strong>{NOM_ETABLISSEMENT}</strong>
          <span>{t('Service')} · {SERVICE.debut} h – {SERVICE.fin} h</span>
          {etatService}
          {boutonDeconnexion}
        </div>
      </aside>
      )}

      <div className="admin-contenu">
        <div className="admin-entete">
          <span className="surtitre">{NOM_ETABLISSEMENT}</span>
          <span className="mention">{formaterDateAvecAnnee(dateDuJour())}</span>
        </div>

        <Suspense
          fallback={
            <div className="chargement" aria-label={t('Chargement…')}>
              <div className="squelette squelette-ligne" />
              <div className="squelette" />
            </div>
          }
        >
          {ongletActif === 'pilotage' && (
            <AdminPilotage
              afficherToast={afficherToast}
              onVoirCommandes={() => choisirOnglet('commandes')}
              onVoirMenus={() => choisirOnglet('menus')}
            />
          )}

          {ongletActif === 'commandes' && (
            <AdminCommandes afficherToast={afficherToast} onVoirMenus={() => choisirOnglet('menus')} />
          )}

          {ongletActif === 'menus' && <AdminMenus afficherToast={afficherToast} />}

          {ongletActif === 'file' && <FileAttente afficherToast={afficherToast} />}

          {ongletActif === 'stocks' && <Stocks afficherToast={afficherToast} />}

          {ongletActif === 'insights' && <Insights afficherToast={afficherToast} />}
        </Suspense>
      </div>

      {/* Téléphone : 4 onglets + « Plus » (File, Insights), pour des boutons assez grands à toucher */}
      <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} idsPlus={['file', 'insights']} />
    </div>
  )
}
