// Point d'entrée de l'appli : charge le style, affiche App et installe les mises à jour dès leur mise en ligne.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.jsx'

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
