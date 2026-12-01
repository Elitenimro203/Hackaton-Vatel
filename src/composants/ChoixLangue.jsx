// Choix de la langue de l'interface (Français / English) : le choix reste sur le téléphone.
import { changerLangue, langueCourante } from '../lib/langue'

const LANGUES = [
  { code: 'fr', nom: 'Français', court: 'FR' },
  { code: 'en', nom: 'English', court: 'EN' },
]

// compact : « FR | EN » posé sur la photo de l'accueil ; sinon les noms en entier (panneau Mon compte)
export default function ChoixLangue({ compact = false }) {
  const langue = langueCourante()
  return (
    <div className={compact ? 'segment choix-langue choix-langue-compact' : 'segment choix-langue'} role="group" aria-label="Langue · Language">
      {LANGUES.map(({ code, nom, court }) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={langue === code}
          aria-label={compact ? nom : undefined}
          className={langue === code ? 'segment-option actif' : 'segment-option'}
          onClick={() => changerLangue(code)}
        >
          {compact ? court : nom}
        </button>
      ))}
    </div>
  )
}
