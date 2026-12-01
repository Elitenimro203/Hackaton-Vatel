// Chiffre qui défile vers sa nouvelle valeur (solde, compteurs du service) : formater transforme le nombre affiché en texte.
import { useNombreAnime } from '../lib/useNombreAnime'

export default function ChiffreAnime({ valeur, formater = String }) {
  const affiche = useNombreAnime(valeur)
  return (
    <span className="chiffre-anime" aria-live="polite">
      {formater(affiche)}
    </span>
  )
}
