// Bloc replié par défaut (<details>) : le titre et un résumé restent visibles, le détail s'ouvre d'un toucher.
import Icone from './Icone'

export default function BlocReplie({ titre, resume, carte = false, children }) {
  return (
    <details className={carte ? 'repli repli-carte' : 'repli'}>
      <summary className="repli-titre">
        <span>
          <span className="sous-titre">{titre}</span>
          {resume && <span className="mention">{resume}</span>}
        </span>
        <Icone nom="chevron-bas" className="repli-icone" />
      </summary>
      <div className="pile repli-contenu">{children}</div>
    </details>
  )
}
