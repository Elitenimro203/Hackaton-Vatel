// Espace admin : onglets Pilotage (tableau de bord et crédit des comptes), Service (commandes du jour au comptoir), Menus, File d'attente, Stocks, Insights (barre latérale sur PC, onglets en bas sur téléphone).
import { lazy, Suspense, useState } from 'react'
import { seDeconnecter } from '../lib/authentification'
import { dateDuJour, formaterDateAvecAnnee } from '../lib/formatage'
import BarreOnglets from '../composants/BarreOnglets'
import Icone from '../composants/Icone'
import { NOM_ETABLISSEMENT, RESTAURANT_PERSONNEL, SERVICE, serviceEnCours } from '../lib/etablissement'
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

export default function Admin({ afficherToast }) {
  const [ongletActif, setOngletActif] = useState('pilotage')
  const [deconnexionEnCours, setDeconnexionEnCours] = useState(false)

  function choisirOnglet(idOnglet) {
    setOngletActif(idOnglet)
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

  return (
    <div className="admin">
      <aside className="barre-laterale">
        <div className="logo">
          Canti<em>Juste</em>
          <span className="surtitre">{t(RESTAURANT_PERSONNEL ? 'L’atelier du restaurant' : 'L’atelier de la cantine')}</span>
        </div>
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
          {serviceEnCours() ? (
            <span className="badge badge-succes">{t('Service en cours')}</span>
          ) : (
            <span className="badge badge-neutre">{t('Hors service')}</span>
          )}
          <button type="button" className="btn btn-secondaire btn-plein" onClick={deconnecter} disabled={deconnexionEnCours}>
            {deconnexionEnCours ? t('Déconnexion…') : t('Se déconnecter')}
          </button>
        </div>
      </aside>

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

          {ongletActif === 'file' && <FileAttente />}

          {ongletActif === 'stocks' && <Stocks afficherToast={afficherToast} />}

          {ongletActif === 'insights' && <Insights afficherToast={afficherToast} />}
        </Suspense>
      </div>

      {/* Téléphone : 4 onglets + « Plus » (File, Insights), pour des boutons assez grands à toucher */}
      <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} idsPlus={['file', 'insights']} />
    </div>
  )
}
