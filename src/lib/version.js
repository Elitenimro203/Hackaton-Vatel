// Version de l'appli affichée en bas de l'accueil : commit déployé et date du build, à l'heure d'Abidjan.
const COMMIT = import.meta.env.VITE_VERSION_COMMIT || 'local'
const DATE = import.meta.env.VITE_VERSION_DATE

function dateCourte(iso) {
  if (!iso) return ''
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Abidjan',
  }).format(new Date(iso))
}

export const VERSION_APPLI = `v ${COMMIT}${DATE ? ` · ${dateCourte(DATE)}` : ''}`
