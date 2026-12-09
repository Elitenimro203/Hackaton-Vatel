// Espace élève ou employé : bandeau « Solde bas » en haut, 4 onglets (À table, Menu, Mes repas, Profil), plus la fiche du plat, « C'est réservé » et la recharge Mobile Money.
import { useState } from 'react'
import BarreOnglets from '../composants/BarreOnglets'
import BandeauSoldeBas from '../composants/BandeauSoldeBas'
import CarteCantine from '../composants/CarteCantine'
import CarteProfilAlimentaire from '../composants/CarteProfilAlimentaire'
import InvitationParent from '../composants/InvitationParent'
import ProfilApercu from '../composants/ProfilApercu'
import ATable from './ATable'
import MenuSemaine from './MenuSemaine'
import FichePlat from './FichePlat'
import ReservationConfirmee from './ReservationConfirmee'
import MesRepas from './MesRepas'
import RechargeMobileMoney from './RechargeMobileMoney'
import RechargeConfirmee from './RechargeConfirmee'
import { soldeEstBas } from '../lib/recharges'
import { formaterMontant } from '../lib/formatage'
import { changerEcran } from '../lib/transitions'
import { t } from '../lib/langue'
import { THEME } from '../lib/etablissement'

// Profil d'après la maquette Appétit v2 : carte seule, passeport court et réglages en lignes (Maison et Palace gardent le leur)
const PROFIL_V2 = THEME === 'appetit'

const ONGLETS = [
  { id: 'table', icone: 'a-table', libelle: 'À table' },
  { id: 'menu', icone: 'calendrier', libelle: 'Menu' },
  { id: 'repas', icone: 'recu', libelle: 'Mes repas' },
  { id: 'profil', icone: 'profil', libelle: 'Profil' },
]

export default function Eleve({ profil, afficherToast, onProfilModifie }) {
  const [ongletActif, setOngletActif] = useState('table')
  const [platOuvert, setPlatOuvert] = useState(null)
  const [platReserve, setPlatReserve] = useState(null)
  const [rechargeOuverte, setRechargeOuverte] = useState(false)
  const [rechargeReussie, setRechargeReussie] = useState(null)

  function choisirOnglet(idOnglet) {
    setPlatOuvert(null)
    setPlatReserve(null)
    setRechargeOuverte(false)
    setRechargeReussie(null)
    setOngletActif(idOnglet)
    window.scrollTo(0, 0)
  }

  // La photo touchée s'envole vers la fiche (si le téléphone gère les transitions)
  function ouvrirPlat(menu, imageSource) {
    changerEcran(() => {
      setPlatOuvert(menu)
      window.scrollTo(0, 0)
    }, imageSource)
  }

  function fermerPlat() {
    changerEcran(() => setPlatOuvert(null))
  }

  function confirmerReservation(menu) {
    // Un repas offert ne change pas le solde : on relit le profil pour les repas offerts restants
    if (profil.droit) onProfilModifie()
    changerEcran(() => {
      setPlatOuvert(null)
      setPlatReserve(menu)
      window.scrollTo(0, 0)
    })
  }

  function ouvrirRecharge() {
    setRechargeOuverte(true)
    window.scrollTo(0, 0)
  }

  function terminerRecharge(recharge) {
    setRechargeOuverte(false)
    setRechargeReussie(recharge)
    onProfilModifie()
    window.scrollTo(0, 0)
  }

  // La recharge, la fiche du plat et l'écran de confirmation passent devant l'onglet en cours
  if (rechargeReussie) {
    return (
      <>
        <RechargeConfirmee recharge={rechargeReussie} libelleRetour={t('Voir mes repas')} onRetour={() => choisirOnglet('repas')} />
        <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} />
      </>
    )
  }

  if (rechargeOuverte) {
    return (
      <>
        <RechargeMobileMoney
          beneficiaire={profil}
          titre={THEME === 'appetit' ? t('Remplis ta carte.') : t('Recharger mon solde')}
          afficherToast={afficherToast}
          onRetour={() => setRechargeOuverte(false)}
          onPayee={terminerRecharge}
        />
        <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} />
      </>
    )
  }

  if (platReserve) {
    return (
      <>
        <ReservationConfirmee menu={platReserve} profil={profil} onVoirMesRepas={() => choisirOnglet('repas')} />
        <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} />
      </>
    )
  }

  if (platOuvert) {
    return (
      <>
        <FichePlat
          key={platOuvert.id}
          menu={platOuvert}
          profil={profil}
          afficherToast={afficherToast}
          onRetour={fermerPlat}
          onReserve={confirmerReservation}
          onModifierProfil={() => choisirOnglet('profil')}
          onOuvrirPlat={ouvrirPlat}
        />
        <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} />
      </>
    )
  }

  return (
    <>
      {soldeEstBas(profil.solde) && (
        <BandeauSoldeBas
          titre={t('Solde bas : recharge avant demain')}
          detail={`Il te reste ${formaterMontant(profil.solde)}`}
          onRecharger={ouvrirRecharge}
        />
      )}

      {ongletActif === 'table' && (
        <ATable
          profil={profil}
          onOuvrirPlat={ouvrirPlat}
          onVoirMenu={() => choisirOnglet('menu')}
          onVoirReservations={() => choisirOnglet('repas')}
        />
      )}

      {ongletActif === 'menu' && (
        <MenuSemaine profil={profil} onOuvrirPlat={ouvrirPlat} onVoirReservations={() => choisirOnglet('repas')} />
      )}

      {ongletActif === 'repas' && (
        <MesRepas
          profil={profil}
          afficherToast={afficherToast}
          onVoirMenu={() => choisirOnglet('menu')}
          onRecharger={ouvrirRecharge}
        />
      )}

      {ongletActif === 'profil' && (
        PROFIL_V2 ? (
          <section className="pile profil-eleve profil-eleve-v2">
            <header className="pile-serree profil-titre-v2">
              <span className="surtitre">{t('Ta carte cantine')}</span>
              <h1>{t('Ta carte, toujours sur toi.')}</h1>
            </header>
            <CarteCantine profil={profil} sansVolet />
            <ProfilApercu profil={profil} afficherToast={afficherToast} onProfilModifie={onProfilModifie} />
          </section>
        ) : (
          <section className="pile profil-eleve">
            <div className="pile">
              <span className="surtitre">{t('Ta carte cantine')}</span>
              <h1>{t('Ta carte, toujours sur toi.')}</h1>
              <p className="aide">{t('Montre-la au comptoir : la cuisine voit ton code du jour et tes allergies d’un seul coup d’œil.')}</p>
              <CarteCantine profil={profil} />
            </div>

            <div className="pile">
              <CarteProfilAlimentaire eleve={profil} afficherToast={afficherToast} onEnregistre={onProfilModifie} />
              <InvitationParent profil={profil} afficherToast={afficherToast} />
            </div>
          </section>
        )
      )}

      <BarreOnglets onglets={ONGLETS} ongletActif={ongletActif} onChoisir={choisirOnglet} />
    </>
  )
}
