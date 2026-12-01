// Onglet Mes enfants du parent : ajouter un enfant avec le code qu'il a créé dans son Profil, une carte par enfant (Aujourd'hui + semaine en pastilles, solde + Recharger, alertes allergie, profil en une ligne ; carte cantine, profil et « Délier » repliés).
import { useCallback, useEffect, useState } from 'react'
import { LONGUEUR_CODE_PARENT, chargerEnfants, delierEnfant, formaterCodeParent, lierEnfantAvecCode, nettoyerCodeParent, prenomDe } from '../lib/enfants'
import { chargerAlertes, marquerAlerteLue } from '../lib/alertes'
import { chargerRepasEnfant } from '../lib/reservations'
import { formaterDate, formaterDateHeure, formaterMontant } from '../lib/formatage'
import { decrireAllergenes, resumerProfil } from '../lib/allergenes'
import { PRIX_ELEVE_PAR_DEFAUT, PRIX_EMPLOYE_PAR_DEFAUT } from '../lib/menus'
import { SEUIL_SOLDE_BAS, soldeEstBas } from '../lib/recharges'
import { useTempsReel } from '../lib/useTempsReel'
import { ecrireMemoire, lireMemoire } from '../lib/memoireEcrans'
import AujourdhuiEnfant from '../composants/AujourdhuiEnfant'
import CarteCantine from '../composants/CarteCantine'
import ChiffreAnime from '../composants/ChiffreAnime'
import CarteProfilAlimentaire from '../composants/CarteProfilAlimentaire'
import Icone from '../composants/Icone'
import BlocReplie from '../composants/BlocReplie'
import '../allergies.css'
import '../recharge.css'
import '../parent.css'
import { t } from '../lib/langue'

// Ajout d'un enfant : le code à 6 caractères créé par l'enfant dans son Profil (valable 24 h, un seul usage)
function FormulaireCodeEnfant({ afficherToast, onLie }) {
  const [code, setCode] = useState('')
  const [erreurCode, setErreurCode] = useState(null)
  const [envoiEnCours, setEnvoiEnCours] = useState(false)
  const complet = code.length === LONGUEUR_CODE_PARENT

  async function envoyer(evenement) {
    evenement.preventDefault()
    if (!complet) return
    setEnvoiEnCours(true)
    const erreur = await lierEnfantAvecCode(code)
    setEnvoiEnCours(false)

    if (erreur) {
      setErreurCode(erreur)
      return
    }
    afficherToast(t('C’est fait : vous suivez maintenant votre enfant.'))
    setCode('')
    onLie()
  }

  return (
    <form className="pile formulaire-code" onSubmit={envoyer} noValidate>
      <ol className="etapes-code">
        <li>
          <span className="etape-numero">1</span>
          <span>{t('Sur le téléphone de votre enfant, ouvrez')} <strong>{t('Profil')}</strong>.</span>
        </li>
        <li>
          <span className="etape-numero">2</span>
          <span>{t('Touchez')} <strong>{t('Créer mon code')}</strong> {t('dans « Ta famille sur CantiJuste ».')}</span>
        </li>
        <li>
          <span className="etape-numero">3</span>
          <span>{t('Saisissez ici les 6 caractères affichés.')}</span>
        </li>
      </ol>

      <div className={erreurCode ? 'champ champ-erreur' : 'champ'}>
        <label htmlFor="code-enfant">{t('Code de votre enfant')}</label>
        <input
          id="code-enfant"
          className="champ-code"
          type="text"
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="one-time-code"
          spellCheck="false"
          placeholder={t('ABC · 234')}
          value={formaterCodeParent(code)}
          onChange={(e) => {
            setCode(nettoyerCodeParent(e.target.value))
            setErreurCode(null)
          }}
          disabled={envoiEnCours}
          aria-describedby="aide-code-enfant"
        />
        <span className="champ-message" id="aide-code-enfant">
          {erreurCode || t('Valable 24 h. Sans ce code, personne ne peut suivre votre enfant.')}
        </span>
      </div>

      <button type="submit" className="btn" disabled={!complet || envoiEnCours}>
        {envoiEnCours ? t('Vérification…') : t('Ajouter mon enfant')}
      </button>
    </form>
  )
}

function FenetreAjoutEnfant({ afficherToast, onLie, onFermer }) {
  useEffect(() => {
    function surTouche(evenement) {
      if (evenement.key === 'Escape') onFermer()
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [onFermer])

  return (
    <div className="voile" onClick={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="fenetre-bas pile" role="dialog" aria-modal="true" aria-labelledby="titre-ajout-enfant">
        <div className="espace-entre">
          <span className="surtitre">{t('Espace parent')}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label={t('Fermer')}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id="titre-ajout-enfant">{t('Ajouter un enfant')}</h2>
        <FormulaireCodeEnfant afficherToast={afficherToast} onLie={onLie} />
      </div>
    </div>
  )
}

function CarteAlerte({ alerte, afficherToast, onLue }) {
  const [envoiEnCours, setEnvoiEnCours] = useState(false)

  async function marquerLue() {
    setEnvoiEnCours(true)
    const erreur = await marquerAlerteLue(alerte.id)
    setEnvoiEnCours(false)
    if (erreur) {
      afficherToast(erreur, 'erreur')
      return
    }
    afficherToast(t('Alerte marquée comme lue.'))
    onLue()
  }

  return (
    <div className="alerte alerte-erreur" role="alert">
      <Icone nom="alerte" />
      <div className="pile-serree">
        <strong>
          {decrireAllergenes(alerte.allergenes)} · {alerte.menus ? formaterDate(alerte.menus.jour) : t('repas réservé')}
        </strong>
        <p>{alerte.message}</p>
        <p className="mention">{t('Reçue le {date}', { date: formaterDateHeure(alerte.cree_le) })}</p>
        <button type="button" className="btn btn-discret btn-petit" onClick={marquerLue} disabled={envoiEnCours}>
          {envoiEnCours ? t('Envoi…') : t('Marquer comme lue')}
        </button>
      </div>
    </div>
  )
}

function CarteEnfant({ enfant, alertes, afficherToast, onRecharger, onDelier, onModifie }) {
  const prenom = prenomDe(enfant)
  const soldeBas = soldeEstBas(enfant.solde)
  const alertesNonLues = alertes.filter((alerte) => alerte.eleve_id === enfant.id && !alerte.lue)
  const resumeProfil = resumerProfil(enfant)
  const prixRepas = enfant.type_usager === 'employe' ? PRIX_EMPLOYE_PAR_DEFAUT : PRIX_ELEVE_PAR_DEFAUT
  // Ses repas (mêmes données que « Ce qu'il mange », partagées en mémoire) pour le bloc Aujourd'hui
  const cleRepas = `repas-enfant:${enfant.id}`
  const [repas, setRepas] = useState(() => lireMemoire(cleRepas) ?? [])
  const [chargementRepas, setChargementRepas] = useState(() => !lireMemoire(cleRepas))

  const chargerRepas = useCallback(async () => {
    const resultat = await chargerRepasEnfant(enfant.id)
    if (!resultat.erreur) {
      ecrireMemoire(cleRepas, resultat.repas)
      setRepas(resultat.repas)
    }
    setChargementRepas(false)
  }, [enfant.id, cleRepas])

  useEffect(() => {
    chargerRepas()
  }, [chargerRepas])

  // Repas servi au comptoir ou réservé par l'enfant : le bloc Aujourd'hui se met à jour seul
  useTempsReel('reservations', chargerRepas, `eleve_id=eq.${enfant.id}`)

  return (
    <article className={soldeBas ? 'carte pile carte-enfant carte-enfant-alerte' : 'carte pile carte-enfant'}>
      <div className="espace-entre">
        <h2 className="carte-titre carte-titre-enfant">{enfant.nom || prenom}</h2>
        <span className="badge badge-neutre">{enfant.type_usager === 'employe' ? t('Employé') : t('Élève')}</span>
      </div>

      <AujourdhuiEnfant repas={repas} prenom={prenom} chargement={chargementRepas} />

      <div className="solde-ligne solde-ligne-enfant">
        <p className="solde-ligne-texte">
          <span className="surtitre">{t('Solde')}</span>
          <strong><ChiffreAnime valeur={enfant.solde} formater={formaterMontant} /></strong>
          <span className={soldeBas ? 'mention mention-safran' : 'mention'}>
            {soldeBas
              ? t('Moins de {montant} : rechargez', { montant: formaterMontant(SEUIL_SOLDE_BAS) })
              : t('{nombre} repas', { nombre: Math.floor(enfant.solde / prixRepas) })}
          </span>
        </p>
        <button type="button" className="btn-recharger" onClick={() => onRecharger(enfant.id)}>
          <Icone nom="carte-bancaire" />
          {t('Recharger')}
        </button>
      </div>

      {alertesNonLues.map((alerte) => (
        <CarteAlerte key={alerte.id} alerte={alerte} afficherToast={afficherToast} onLue={onModifie} />
      ))}

      <p className="ligne-profil-enfant">
        <Icone nom="bouclier" />
        <span>
          {resumeProfil ? t('Allergies et régime : {profil}', { profil: resumeProfil }) : t('Aucune allergie déclarée')}
          {alertesNonLues.length === 0 && <span className="mention"> {t('· aucune alerte')}</span>}
        </span>
      </p>

      <BlocReplie titre={t('Carte cantine et profil alimentaire')} resume={t('Allergies, carte, délier')}>
        <CarteCantine profil={enfant} />
        <CarteProfilAlimentaire eleve={enfant} afficherToast={afficherToast} onEnregistre={onModifie} pourParent />
        <button type="button" className="btn btn-danger btn-petit btn-delier" onClick={() => onDelier(enfant)}>
          {t('Délier ce compte')}
        </button>
      </BlocReplie>
    </article>
  )
}

// La mémoire est vidée à la déconnexion : une clé fixe suffit pour le parent connecté
const CLE_MEMOIRE = 'mes-enfants'

export default function MesEnfants({ afficherToast, onRecharger, onLiensModifies }) {
  const [enfants, setEnfants] = useState(() => lireMemoire(CLE_MEMOIRE)?.enfants ?? [])
  const [alertes, setAlertes] = useState(() => lireMemoire(CLE_MEMOIRE)?.alertes ?? [])
  const [chargement, setChargement] = useState(() => !lireMemoire(CLE_MEMOIRE))
  const [erreur, setErreur] = useState(null)
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [aDelier, setADelier] = useState(null)
  const [delierEnCours, setDelierEnCours] = useState(false)

  const charger = useCallback(async () => {
    const [resultatEnfants, resultatAlertes] = await Promise.all([chargerEnfants(), chargerAlertes()])
    if (!resultatEnfants.erreur && !resultatAlertes.erreur) {
      ecrireMemoire(CLE_MEMOIRE, { enfants: resultatEnfants.enfants, alertes: resultatAlertes.alertes })
    }
    setEnfants(resultatEnfants.enfants)
    setAlertes(resultatAlertes.alertes)
    setErreur(resultatEnfants.erreur || resultatAlertes.erreur)
    setChargement(false)
  }, [])

  useEffect(() => {
    charger()
  }, [charger])

  // Une alerte ou un changement de solde apparaît sans recharger la page
  useTempsReel('alertes', charger)
  useTempsReel('profiles', charger)

  const fermerFormulaire = useCallback(() => setFormulaireOuvert(false), [])

  function apresLien() {
    setFormulaireOuvert(false)
    charger()
    onLiensModifies()
  }

  async function confirmerDelier() {
    setDelierEnCours(true)
    const erreurDelier = await delierEnfant(aDelier.id)
    setDelierEnCours(false)
    const prenom = prenomDe(aDelier)
    setADelier(null)

    if (erreurDelier) {
      afficherToast(erreurDelier, 'erreur')
      return
    }
    afficherToast(t('{prenom} n’est plus lié à votre compte.', { prenom }))
    charger()
    onLiensModifies()
  }

  return (
    <section className="pile mes-enfants">
      <span className="surtitre">
        {enfants.length === 1 ? t('Espace parent · pour {prenom}', { prenom: prenomDe(enfants[0]) }) : t('Espace parent')}
      </span>
      <h1>{t('Bien manger, l’esprit léger.')}</h1>

      {chargement && (
        <div className="chargement" aria-label={t('Chargement de vos enfants…')}>
          <div className="squelette" />
          <div className="squelette squelette-ligne" />
        </div>
      )}

      {!chargement && erreur && (
        <div className="alerte alerte-erreur" role="alert">
          <Icone nom="alerte" />
          <div>
            <strong>{t('Impossible de charger vos enfants')}</strong>
            <p>{erreur}</p>
          </div>
        </div>
      )}

      {!chargement && !erreur && enfants.length === 0 && (
        <div className="carte pile accueil-parent">
          <span className="invitation-parent-icone" aria-hidden="true">
            <Icone nom="enfants" />
          </span>
          <h2 className="carte-titre">{t('Suivez les repas de votre enfant')}</h2>
          <p className="aide">{t('Son solde, ce qu’il mange et une alerte en cas d’allergie. Il vous suffit du code qu’il crée sur son téléphone.')}</p>
          <FormulaireCodeEnfant afficherToast={afficherToast} onLie={apresLien} />
        </div>
      )}

      {!chargement && enfants.map((enfant) => (
        <CarteEnfant
          key={enfant.id}
          enfant={enfant}
          alertes={alertes}
          afficherToast={afficherToast}
          onRecharger={onRecharger}
          onDelier={setADelier}
          onModifie={charger}
        />
      ))}

      {!chargement && !erreur && enfants.length > 0 && (
        <button type="button" className="tuile-ajout" onClick={() => setFormulaireOuvert(true)}>
          <span className="tuile-ajout-icone" aria-hidden="true">
            <Icone nom="plus" />
          </span>
          <span className="tuile-ajout-texte">
            <strong>{t('Ajouter un enfant')}</strong>
            <span className="mention">{t('Avec le code créé sur son téléphone')}</span>
          </span>
          <Icone nom="suivant" className="tuile-ajout-fleche" />
        </button>
      )}

      {formulaireOuvert && <FenetreAjoutEnfant afficherToast={afficherToast} onLie={apresLien} onFermer={fermerFormulaire} />}

      {aDelier && (
        <div className="voile">
          <div className="fenetre-bas fenetre-centre" role="alertdialog" aria-modal="true" aria-labelledby="titre-delier">
            <h2 id="titre-delier">{t('Délier {prenom}\u00A0?', { prenom: prenomDe(aDelier) })}</h2>
            <p className="aide">
              {t('Vous ne verrez plus son solde, ses repas ni ses alertes. Son compte et son solde restent intacts : vous pourrez le lier à nouveau avec un nouveau code créé sur son téléphone.')}
            </p>
            <button type="button" className="btn btn-secondaire" onClick={() => setADelier(null)} disabled={delierEnCours}>
              {t('Garder le lien')}
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmerDelier} disabled={delierEnCours}>
              {delierEnCours ? t('Envoi…') : t('Oui, délier')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
