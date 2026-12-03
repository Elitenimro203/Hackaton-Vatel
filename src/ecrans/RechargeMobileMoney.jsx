// Écran de recharge Mobile Money (élève ou parent), façon appli de paiement : grand montant au centre (500 à 50 000 F) avec puces rapides, puis opérateur en liste et numéro.
// Paiement réel : redirection vers la page CinetPay. Paiement simulé (démo) : attente de 2 secondes puis recharge via la RPC.
import { useEffect, useRef, useState } from 'react'
import {
  DUREE_SIMULATION,
  MONTANT_MAX_RECHARGE,
  MONTANT_MIN_RECHARGE,
  MONTANTS_RAPIDES,
  OPERATEURS,
  chiffresDuMontant,
  formaterNumero,
  numeroValide,
  rechargerMobileMoney,
  soldeEstBas,
  verifierMontantRecharge,
} from '../lib/recharges'
import { demarrerPaiementReel, lirePaiementSimule } from '../lib/paiements'
import { formaterMontant, formaterNombre, initiales, libelleTypeUsager } from '../lib/formatage'
import { PRIX_ELEVE_PAR_DEFAUT, PRIX_EMPLOYE_PAR_DEFAUT } from '../lib/menus'
import { THEME } from '../lib/etablissement'
import Icone from '../composants/Icone'
import '../reservation.css'
import '../recharge.css'
import { t } from '../lib/langue'

// Couleur de chaque opérateur (pastille) : repère visuel, comme dans les applis de paiement
const CLASSES_OPERATEUR = {
  Wave: 'operateur-wave',
  'Orange Money': 'operateur-orange',
  'MTN MoMo': 'operateur-mtn',
}

// Appétit (maquette v2) : écran court, le solde dit en une phrase (ou la carte de l'enfant chez le parent)
const RECHARGE_COMPACTE = THEME === 'appetit'

function attendre(millisecondes) {
  return new Promise((resoudre) => setTimeout(resoudre, millisecondes))
}

export default function RechargeMobileMoney({ beneficiaire, pourParent, titre, aide, selecteur, complement, onRetour, afficherToast, onPayee }) {
  const [operateur, setOperateur] = useState(OPERATEURS[0])
  // Un seul montant, tapé au centre ou choisi d'une puce (5 000 F par défaut)
  const [montantSaisi, setMontantSaisi] = useState(String(MONTANTS_RAPIDES[1]))
  const [numero, setNumero] = useState('')
  const [paiementEnCours, setPaiementEnCours] = useState(false)
  const [paiementSimule, setPaiementSimule] = useState(true)
  // Le bouton Payer reste actif : les erreurs s'affichent sous les champs après un premier essai
  const [essaiPaiement, setEssaiPaiement] = useState(false)
  const champNumero = useRef(null)
  const prenom = (beneficiaire.nom || '').trim().split(' ')[0] || (pourParent ? t('Votre enfant') : t('Toi'))
  const soldeBas = soldeEstBas(beneficiaire.solde)
  const numeroOk = numeroValide(numero)
  const montant = Number(montantSaisi)
  const erreurMontant = montantSaisi ? verifierMontantRecharge(montant) : t('Tape un montant en chiffres, sans virgule.')
  const montantAffiche = montantSaisi ? formaterNombre(montant) : ''
  const prixRepas = beneficiaire.type_usager === 'employe' ? PRIX_EMPLOYE_PAR_DEFAUT : PRIX_ELEVE_PAR_DEFAUT
  const repasDuSolde = Math.floor(beneficiaire.solde / prixRepas)

  useEffect(() => {
    let actif = true
    lirePaiementSimule().then((simule) => actif && setPaiementSimule(simule))
    return () => {
      actif = false
    }
  }, [])

  function choisirMontantRapide(valeur) {
    setMontantSaisi(String(valeur))
  }

  async function payer(evenement) {
    evenement.preventDefault()
    if (erreurMontant) {
      afficherToast(erreurMontant, 'erreur')
      return
    }
    if (!numeroOk) {
      setEssaiPaiement(true)
      champNumero.current?.focus()
      return
    }
    setPaiementEnCours(true)

    // Paiement réel : la page sécurisée de l'opérateur prend le relais, puis ramène sur l'appli (?paiement=…)
    if (!paiementSimule) {
      const resultat = await demarrerPaiementReel(beneficiaire.id, montant, operateur, numero)
      if (resultat.erreur) {
        setPaiementEnCours(false)
        afficherToast(resultat.erreur, 'erreur')
        return
      }
      window.location.assign(resultat.adresse_paiement)
      return
    }

    // Simulation : on laisse le temps de « valider sur le téléphone » avant de créditer
    await attendre(DUREE_SIMULATION)
    const resultat = await rechargerMobileMoney(beneficiaire.id, montant, operateur)
    setPaiementEnCours(false)

    if (resultat.erreur) {
      afficherToast(resultat.erreur, 'erreur')
      return
    }
    afficherToast(t('{montant} ajoutés au solde de {prenom}.', { montant: formaterMontant(montant), prenom }))
    onPayee({ montant, operateur, numero: formaterNumero(numero), nouveauSolde: resultat.nouveauSolde, prenom })
  }

  // Surtitre, titre et aide : en Appétit ils passent au-dessus des deux colonnes sur grand écran
  const enteteRecharge = (
    <>
      {RECHARGE_COMPACTE ? (
        <div className="recharge-entete">
          {onRetour && (
            <button type="button" className="btn-icone" onClick={onRetour} aria-label={t('Retour à Mes repas')}>
              <Icone nom="retour" />
            </button>
          )}
          <span className="surtitre">{pourParent ? t('Recharger') : t('Recharge Mobile Money')}</span>
          {paiementSimule ? (
            <span className="badge badge-neutre">{t('Simulation')}</span>
          ) : (
            <span className="badge badge-succes"><Icone nom="cadenas" />{t('Paiement sécurisé')}</span>
          )}
        </div>
      ) : (
        <>
          {onRetour && (
            <button type="button" className="btn btn-discret btn-petit lien-retour" onClick={onRetour}>
              <span className="avec-icone">
                <Icone nom="retour" />
                {t('Mes repas')}
              </span>
            </button>
          )}
          <div className="espace-entre">
            <span className="surtitre">{t('Recharge Mobile Money')}</span>
            {paiementSimule ? (
              <span className="badge badge-neutre"><Icone nom="fiole" />{t('Simulation')}</span>
            ) : (
              <span className="badge badge-succes"><Icone nom="cadenas" />{t('Paiement sécurisé')}</span>
            )}
          </div>
        </>
      )}
      <h1>{titre}</h1>
      {aide && <p className="aide">{aide}</p>}
    </>
  )

  return (
    <section className={RECHARGE_COMPACTE ? 'pile recharge-mm recharge-mm-v2' : 'pile recharge-mm'}>
      {RECHARGE_COMPACTE && <header className="pile recharge-titre-v2">{enteteRecharge}</header>}
      <div className="pile recharge-cote">
        {!RECHARGE_COMPACTE && enteteRecharge}
        {RECHARGE_COMPACTE && !pourParent && (
          <p className="recharge-solde">
            {t('Solde actuel :')} <strong>{formaterMontant(beneficiaire.solde)}</strong> · {t('{nombre} repas', { nombre: repasDuSolde })}
          </p>
        )}
        {RECHARGE_COMPACTE && pourParent && (
          <div className="carte recharge-enfant">
            <span className="entete-avatar" aria-hidden="true">{initiales(beneficiaire.nom)}</span>
            <div>
              <strong>{beneficiaire.nom || prenom}</strong>
              <span className="mention">{t('Solde : {solde} · {nombre} repas', { solde: formaterMontant(beneficiaire.solde), nombre: repasDuSolde })}</span>
            </div>
          </div>
        )}
        {!RECHARGE_COMPACTE && (
        <div className="carte-beneficiaire">
          <span className="surtitre">
            {pourParent ? t('Solde actuel') : t('Ton solde')} · {libelleTypeUsager(beneficiaire.type_usager)}
          </span>
          <p className="nom-solde">{formaterMontant(beneficiaire.solde)}</p>
          <p className="mention">{beneficiaire.nom || prenom}</p>
          {soldeBas && (
            <p className="solde-bas-texte">{pourParent ? t('Solde bas : rechargez avant demain') : t('Solde bas : recharge avant demain')}</p>
          )}
        </div>
        )}
        {selecteur}
        {complement && <div className="recharge-complement">{complement}</div>}
      </div>

      <form className="pile" onSubmit={payer}>
        <div className={montantSaisi && erreurMontant ? 'montant-central montant-central-erreur' : 'montant-central'}>
          <label htmlFor="montant-recharge" className="libelle-groupe">{RECHARGE_COMPACTE ? t('Montant') : t('Montant de la recharge')}</label>
          <div className="montant-central-saisie">
            <input
              id="montant-recharge"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={montantAffiche}
              size={Math.max(montantAffiche.length, 1)}
              onChange={(e) => setMontantSaisi(chiffresDuMontant(e.target.value))}
              disabled={paiementEnCours}
              aria-describedby="aide-montant"
            />
            <span className="montant-central-unite" aria-hidden="true">F</span>
          </div>
          <span className="champ-message" id="aide-montant">
            {montantSaisi && erreurMontant
              ? erreurMontant
              : RECHARGE_COMPACTE
                ? t('soit {nombre} repas de plus', { nombre: Math.floor(montant / prixRepas) })
                : t('De {min} à {max} par recharge.', { min: formaterMontant(MONTANT_MIN_RECHARGE), max: formaterMontant(MONTANT_MAX_RECHARGE) })}
          </span>
          <div className="puces-montant" role="group" aria-label={t('Montants rapides')}>
            {MONTANTS_RAPIDES.map((valeur) => (
              <button
                key={valeur}
                type="button"
                className={montant === valeur ? 'puce-montant actif' : 'puce-montant'}
                aria-pressed={montant === valeur}
                onClick={() => choisirMontantRapide(valeur)}
                disabled={paiementEnCours}
              >
                {formaterMontant(valeur)}
              </button>
            ))}
          </div>
        </div>

        <fieldset className="groupe-choix">
          <legend className="libelle-groupe">{pourParent ? t('Choisissez un moyen de paiement') : t('Choisis un moyen de paiement')}</legend>
          <div className="liste-operateurs">
            {OPERATEURS.map((nomOperateur) => (
              <label key={nomOperateur} className="ligne-operateur">
                <input
                  type="radio"
                  name="operateur"
                  value={nomOperateur}
                  checked={operateur === nomOperateur}
                  onChange={() => setOperateur(nomOperateur)}
                  disabled={paiementEnCours}
                />
                <span className={`pastille-operateur ${CLASSES_OPERATEUR[nomOperateur] || ''}`} aria-hidden="true">
                  {nomOperateur.slice(0, 1)}
                </span>
                <span className="ligne-operateur-nom">{nomOperateur}</span>
                <span className="ligne-operateur-coche" aria-hidden="true">
                  <Icone nom="coche" />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className={essaiPaiement && !numeroOk ? 'champ champ-erreur' : 'champ'}>
          <label htmlFor="numero-mobile-money">{t('Numéro {operateur}', { operateur })}</label>
          <input
            id="numero-mobile-money"
            ref={champNumero}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="07 08 09 10 11"
            value={formaterNumero(numero)}
            onChange={(e) => setNumero(e.target.value)}
            disabled={paiementEnCours}
            aria-invalid={essaiPaiement && !numeroOk}
          />
          <span className="champ-message">
            {essaiPaiement && !numeroOk ? t('Numéro incomplet : il faut 10 chiffres.') : t('10 chiffres, sans l’indicatif +225.')}
          </span>
        </div>

        <button type="submit" className="btn btn-centre" disabled={paiementEnCours}>
          {paiementEnCours
            ? t('Paiement…')
            : erreurMontant
              ? t('Payer')
              : RECHARGE_COMPACTE && pourParent
                ? t('Payer {montant} pour {prenom}', { montant: formaterMontant(montant), prenom })
                : t('Payer · {montant}', { montant: formaterMontant(montant) })}
        </button>
        {!(RECHARGE_COMPACTE && paiementSimule) && (
        <p className="mention centre mention-paiement">
          {paiementSimule ? t('Simulation de paiement · Aucun débit réel') : t('Paiement sécurisé par CinetPay · Le solde est crédité après confirmation')}
        </p>
        )}
      </form>

      {paiementEnCours && (
        <div className="voile">
          <div className="fenetre-bas fenetre-centre attente-paiement" role="alertdialog" aria-modal="true" aria-labelledby="titre-attente">
            <div className="anneau anneau-grand" aria-hidden="true" />
            <h2 id="titre-attente">{paiementSimule ? t('Paiement en cours…') : t('Ouverture du paiement…')}</h2>
            <p className="aide">
              {paiementSimule
                ? t(pourParent ? 'Validez {montant} sur le {numero} avec {operateur}.' : 'Valide {montant} sur le {numero} avec {operateur}.', { montant: formaterMontant(montant), numero: formaterNumero(numero), operateur })
                : t('{montant} avec {operateur} : la page sécurisée de l’opérateur va s’ouvrir.', { montant: formaterMontant(montant), operateur })}
            </p>
            {paiementSimule && <span className="badge badge-neutre"><Icone nom="fiole" />{t('Simulation · aucun débit réel')}</span>}
          </div>
        </div>
      )}
    </section>
  )
}
