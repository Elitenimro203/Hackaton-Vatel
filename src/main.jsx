// Point d'entrée de l'appli : charge le style, le thème et l'habillage du client, affiche App et installe les mises à jour dès leur mise en ligne.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { CLARTE, COULEUR_PRINCIPALE, THEME } from './lib/etablissement'

// Texte lisible sur la couleur du client : sombre sur une couleur claire, blanc sur une couleur foncée
function texteSurCouleur(couleur) {
  const [rouge, vert, bleu] = [1, 3, 5].map((debut) => parseInt(couleur.slice(debut, debut + 2), 16))
  const luminance = (0.299 * rouge + 0.587 * vert + 0.114 * bleu) / 255
  return luminance > 0.6 ? '#14120F' : '#FFFFFF'
}

// Le thème et l'habillage de cet établissement s'appliquent avant le premier affichage (couleurs dans index.css)
const racine = document.documentElement
racine.dataset.theme = THEME
racine.dataset.clarte = CLARTE
const COULEURS_BARRE = { appetit: '#1A1310', maison: CLARTE === 'clair' ? '#F7F3EC' : '#0E0D0B' }
document.getElementById('couleur-theme').setAttribute('content', COULEURS_BARRE[THEME])
if (COULEUR_PRINCIPALE) {
  racine.style.setProperty('--piment', COULEUR_PRINCIPALE)
  racine.style.setProperty('--piment-clair', `color-mix(in srgb, ${COULEUR_PRINCIPALE} 78%, white)`)
  racine.style.setProperty('--piment-halo', `color-mix(in srgb, ${COULEUR_PRINCIPALE} 28%, transparent)`)
  racine.style.setProperty('--piment-fond', `color-mix(in srgb, ${COULEUR_PRINCIPALE} 12%, transparent)`)
  racine.style.setProperty('--sur-piment', texteSurCouleur(COULEUR_PRINCIPALE))
  // Les accents (jour choisi, prix, liens) suivent la même couleur, éclaircie sur fond sombre pour rester lisibles
  const accent = CLARTE === 'clair' ? COULEUR_PRINCIPALE : `color-mix(in srgb, ${COULEUR_PRINCIPALE} 55%, white)`
  racine.style.setProperty('--safran', accent)
  racine.style.setProperty('--safran-fond', `color-mix(in srgb, ${COULEUR_PRINCIPALE} 12%, transparent)`)
}

const UNE_HEURE = 60 * 60 * 1000

// Nouvelle version déployée : la page se recharge seule ; une appli restée ouverte vérifie toutes les heures
registerSW({
  immediate: true,
  onRegisteredSW(_adresse, enregistrement) {
    if (enregistrement) setInterval(() => enregistrement.update(), UNE_HEURE)
  },
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
