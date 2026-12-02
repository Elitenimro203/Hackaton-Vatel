// Carte de remise du comptoir : qui, quel plat, payé, et en rouge l'allergie à vérifier ; un seul bouton pour remettre le repas.
import { decrireAllergenes, nommerAllergenes } from '../lib/allergenes'
import { libelleRegime } from '../lib/regimes'
import { formaterCodeRetrait, formaterCreneau, formaterMontant, initiales, libelleDuProfil, prenomAffiche } from '../lib/formatage'
import PhotoPlat from './PhotoPlat'
import Icone from './Icone'
import { RESTAURANT_PERSONNEL } from '../lib/etablissement'
import { t } from '../lib/langue'

export default function CarteRemise({ ticket, enCours, onRemettre, onAnnuler }) {
  const prenom = prenomAffiche(ticket.nom)
  const risques = ticket.risques || []
  const autresAllergies = (ticket.allergies || []).filter((allergie) => !risques.includes(allergie))
  const aRegime = ticket.regime && ticket.regime !== 'aucun'
  const aVerifier = risques.length > 0

  return (
    <section className="pile remise">
      <div className="remise-valable">
        <span className="remise-valable-coche" aria-hidden="true"><Icone nom="coche" /></span>
        <div>
          <span className="surtitre">{t('Ticket valable · {code}', { code: formaterCodeRetrait(ticket.code_retrait) })}</span>
          <span className="mention">{ticket.creneau ? `${t('Réservé')} · ${formaterCreneau(ticket.creneau)}` : t('Réservé')}</span>
        </div>
      </div>

      <article className="carte pile">
        <div className="remise-convive">
          <span className="remise-avatar" aria-hidden="true">{initiales(ticket.nom)}</span>
          <div>
            <strong className="remise-nom">{ticket.nom}</strong>
            <span className="mention">{libelleDuProfil({ role: 'eleve', type_usager: ticket.type_usager })}</span>
          </div>
        </div>

        <PhotoPlat adresse={ticket.photo_url} nomPlat={ticket.plat}>
          {risques.length > 0 && (
            <div className="allergenes remise-risques">
              {risques.map((risque) => (
                <span key={risque} className="allergene allergene-danger">{decrireAllergenes([risque])}</span>
              ))}
            </div>
          )}
        </PhotoPlat>
        <h1 className="nom-plat remise-plat">{ticket.plat}</h1>
        <div className="espace-entre remise-paye">
          {ticket.montant === 0 ? (
            <>
              <span className="mention">{t('Repas pris en charge par l’établissement')}</span>
              <span className="badge badge-succes">{t('Offert')}</span>
            </>
          ) : (
            <>
              <span className="mention">{t('Payé à la réservation')}</span>
              <strong className="prix texte-safran">{formaterMontant(ticket.montant)}</strong>
            </>
          )}
        </div>
      </article>

      {aVerifier && (
        <div className="alerte alerte-erreur remise-alerte" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Allergie : le plat contient {allergenes}', { allergenes: nommerAllergenes(risques) })}</strong>
            <p>
              {RESTAURANT_PERSONNEL
                ? t('{prenom} a réservé quand même, en connaissance de cause.', { prenom })
                : t('{prenom} a réservé quand même, ses parents sont prévenus.', { prenom })}
              {ticket.plat_remplacement ? ` ${t('Propose le plat de remplacement : {plat}.', { plat: ticket.plat_remplacement })}` : ''}
            </p>
          </div>
        </div>
      )}

      {(autresAllergies.length > 0 || aRegime || ticket.autre_allergie) && (
        <div className="alerte alerte-attention">
          <Icone nom="bouclier" className="icone-safran" />
          <div>
            <strong>{t('À savoir avant de servir')}</strong>
            <p>
              {[
                autresAllergies.length > 0 && `${t('Allergies')} : ${decrireAllergenes(autresAllergies)}`,
                ticket.autre_allergie && `${t('Autre allergie')} : ${ticket.autre_allergie}`,
                aRegime && `${t('Régime')} : ${libelleRegime(ticket.regime)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
      )}

      <button type="button" className="btn" onClick={onRemettre} disabled={enCours}>
        {enCours ? t('Remise…') : aVerifier ? t('J’ai vérifié, remettre') : t('Remettre l’assiette')}
      </button>
      <button type="button" className="btn btn-discret" onClick={onAnnuler} disabled={enCours}>
        {t('Ce n’est pas le bon code')}
      </button>
    </section>
  )
}
