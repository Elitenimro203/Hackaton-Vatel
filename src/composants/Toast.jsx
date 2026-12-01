// Message flottant vert ou rouge (affiché par le hook useToast) : la coche se dessine au succès, le message tremble à l'erreur.
import Icone from './Icone'

export default function Toast({ message }) {
  if (!message) return null

  return (
    <div key={message.cle} className={`toast toast-${message.type}`} role="status" aria-live="polite">
      {message.type === 'erreur' ? (
        <Icone nom="alerte" className="toast-icone" />
      ) : (
        <svg className="toast-icone toast-coche" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M7 12.5l3.2 3.2L17 9" />
        </svg>
      )}
      <span>{message.texte}</span>
    </div>
  )
}
