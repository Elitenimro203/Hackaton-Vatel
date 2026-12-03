// Carte cantine virtuelle : identité du convive, tarif, solde et code de retrait du jour (les allergies sont sur le passeport alimentaire, juste dessous), lisibles d'un seul regard au comptoir.
import { useCallback, useEffect, useState } from 'react'
import { soldeEstBas } from '../lib/recharges'
import { PRIX_ELEVE_PAR_DEFAUT, PRIX_EMPLOYE_PAR_DEFAUT } from '../lib/menus'
import { chargerTicketDuJour } from '../lib/reservations'
import { useTempsReel } from '../lib/useTempsReel'
import { formaterCodeRetrait, formaterCreneau, formaterMontant, HORAIRE_SERVICE, libelleTypeUsager } from '../lib/formatage'
import Icone from './Icone'
import { NOM_ETABLISSEMENT } from '../lib/etablissement'
import { t } from '../lib/langue'
import Logo from './Logo'

// « CJ 4F2A · 9C31 » : numéro de carte stable, tiré de l'identifiant du compte
function numeroDeCarte(idCompte) {
  const chiffres = idCompte.replace(/-/g, '').slice(0, 8).toUpperCase()
  return `CJ ${chiffres.slice(0, 4)} · ${chiffres.slice(4, 8)}`
}

// sansVolet : carte seule, sans le ticket du jour ni la validité dessous (Profil Appétit v2)
export default function CarteCantine({ profil, sansVolet = false }) {
  const [ticketDuJour, setTicketDuJour] = useState(null)

  const chargerTicket = useCallback(async () => {
    setTicketDuJour(await chargerTicketDuJour(profil.id))
  }, [profil.id])

  useEffect(() => {
    chargerTicket()
  }, [chargerTicket])

  // Un repas réservé ou servi aujourd'hui : la carte change toute seule
  useTempsReel('reservations', chargerTicket, `eleve_id=eq.${profil.id}`)

  const estEmploye = profil.type_usager === 'employe'
  const prixRepas = estEmploye ? PRIX_EMPLOYE_PAR_DEFAUT : PRIX_ELEVE_PAR_DEFAUT
  const soldeBas = soldeEstBas(profil.solde)
  const anneeScolaire = new Date().getMonth() >= 8 ? new Date().getFullYear() : new Date().getFullYear() - 1

  return (
    <figure className="carte-cantine-bloc">
      <article
        className={soldeBas ? 'carte-cantine carte-cantine-bas' : 'carte-cantine'}
        aria-label={t('Carte cantine de {nom}, solde {montant}', { nom: profil.nom || t('ce compte'), montant: formaterMontant(profil.solde) })}
      >
        <div className="carte-cantine-motif" aria-hidden="true" />

        <header className="carte-cantine-haut">
          <Logo className="carte-cantine-logo" surtitre={NOM_ETABLISSEMENT} />
          <span className="carte-cantine-puce" aria-hidden="true" />
        </header>

        <div className="carte-cantine-solde">
          <span className="carte-cantine-libelle">{t('Solde')}</span>
          <span className="carte-cantine-montant">{formaterMontant(profil.solde)}</span>
          <span className="carte-cantine-libelle">
            {t('{nombre} repas à {prix}', { nombre: Math.floor(profil.solde / prixRepas), prix: formaterMontant(prixRepas) })}
          </span>
        </div>

        <footer className="carte-cantine-bas-de-carte">
          <div className="carte-cantine-identite">
            <span className="carte-cantine-libelle">{t('Titulaire')}</span>
            <strong className="carte-cantine-nom">{profil.nom || t('Convive')}</strong>
          </div>
          <div className="carte-cantine-statut">
            <span className="carte-cantine-pastille">{libelleTypeUsager(profil.type_usager)}</span>
            <span className="carte-cantine-numero">{numeroDeCarte(profil.id)}</span>
          </div>
        </footer>
      </article>

      {!sansVolet && (
        <figcaption className="carte-cantine-volet">
          <div className="carte-cantine-ligne">
            <Icone nom="ticket" className="icone-safran" />
            {ticketDuJour ? (
              <span>
                {t('Aujourd’hui')} · <strong>{ticketDuJour.plat}</strong> · {t('code')}{' '}
                <strong className="carte-cantine-code">{formaterCodeRetrait(ticketDuJour.code)}</strong>
                {' '}· {ticketDuJour.creneau ? t('passe à {heure}', { heure: formaterCreneau(ticketDuJour.creneau) }) : HORAIRE_SERVICE}
              </span>
            ) : (
              <span>{t('Pas de repas réservé aujourd’hui.')}</span>
            )}
          </div>


          <p className="mention carte-cantine-validite">
            {t('Carte valable pour l’année {debut}–{fin}. Elle se met à jour toute seule à chaque recharge et chaque repas.', { debut: anneeScolaire, fin: anneeScolaire + 1 })}
          </p>
        </figcaption>
      )}
    </figure>
  )
}
