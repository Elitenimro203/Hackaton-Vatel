// Page « Sécurité et données » pour les directions qui évaluent l'appli : où vivent les données, qui y accède, comment l'argent est protégé.
import { NOM_ETABLISSEMENT } from '../lib/etablissement'
import { useToucheEchap } from '../lib/useToucheEchap'
import Icone from './Icone'
import { t } from '../lib/langue'

const ENGAGEMENTS = [
  {
    titre: 'Vos données à part',
    points: [
      'Chaque client a sa propre base de données : aucune donnée n’est partagée entre deux établissements.',
      'Hébergement chez Supabase (base PostgreSQL) et Vercel (appli), chiffré en transit (HTTPS) et au repos.',
      'Rien n’est vendu ni utilisé pour de la publicité.',
    ],
  },
  {
    titre: 'Chacun ne voit que ce qui le concerne',
    points: [
      'Des règles dans la base elle-même (Row Level Security, sur chaque table) : un collaborateur ne lit que ses repas et son solde.',
      'Le comptoir voit le nom, le plat et les allergies au moment de servir, rien de plus.',
      'L’inscription peut être réservée à la liste fournie par vos ressources humaines.',
    ],
  },
  {
    titre: 'L’argent ne se touche pas depuis le téléphone',
    points: [
      'Chaque débit, crédit ou remboursement passe par une fonction contrôlée côté serveur, jamais par l’appli.',
      'Les paiements Mobile Money passent par CinetPay : aucun code ni numéro de carte n’est gardé.',
      'Un journal comptable et des exports mensuels permettent de tout rapprocher.',
    ],
  },
  {
    titre: 'Allergies et données personnelles',
    points: [
      'Les allergies sont vérifiées à la réservation, puis affichées au comptoir avant la remise du plat.',
      'Chaque personne peut consulter et supprimer ses données ; les montants restent, sans nom, pour la comptabilité.',
      'Conforme à la loi ivoirienne n° 2013-450 ; la déclaration à l’ARTCI est faite avant chaque mise en service.',
    ],
  },
  {
    titre: 'Fiabilité',
    points: [
      'Sauvegarde quotidienne de la base, restaurable sur demande.',
      'Chaque version est vérifiée automatiquement avant sa mise en ligne (contrôles, tests de la base, parcours réserver, servir et recharger).',
      'Engagement de service écrit : disponibilité, délai de réponse et contact pendant le service de midi.',
    ],
  },
]

export default function FenetreSecurite({ onFermer }) {
  useToucheEchap(onFermer)

  return (
    <div className="voile" onClick={(e) => e.target === e.currentTarget && onFermer()}>
      <div className="fenetre-bas politique" role="dialog" aria-modal="true" aria-labelledby="titre-securite">
        <div className="espace-entre">
          <span className="surtitre">{NOM_ETABLISSEMENT}</span>
          <button type="button" className="btn-icone btn-fermer" onClick={onFermer} aria-label={t('Fermer')}>
            <Icone nom="fermer" />
          </button>
        </div>
        <h2 id="titre-securite">{t('Sécurité et données')}</h2>
        <p className="aide">{t('Ce que nous garantissons à votre direction, à vos équipes et à vos convives.')}</p>

        {ENGAGEMENTS.map((engagement) => (
          <section key={engagement.titre} className="pile-serree">
            <h3>{t(engagement.titre)}</h3>
            <ul className="liste">
              {engagement.points.map((point) => (
                <li key={point}>{t(point)}</li>
              ))}
            </ul>
          </section>
        ))}

        <button type="button" className="btn btn-secondaire" onClick={onFermer}>
          {t('Fermer')}
        </button>
      </div>
    </div>
  )
}
