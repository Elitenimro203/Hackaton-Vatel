// Point d'entrée de l'appli : charge le style et le thème, affiche App et installe les mises à jour dès leur mise en ligne.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'
import { THEME } from './lib/etablissement'

// Le thème choisi pour cet établissement s'applique avant le premier affichage (couleurs dans index.css)
document.documentElement.dataset.theme = THEME
if (THEME === 'maison') document.getElementById('couleur-theme').setAttribute('content', '#0E0D0B')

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
