// Choix d'un fichier en français : une tuile « Choisir un fichier » à la place du bouton gris du navigateur (en anglais).
import Icone from './Icone'

export default function ChampFichier({ id, libelle, accept, nomFichier, aide, onChange, disabled }) {
  return (
    <div className="champ">
      <span className="champ-libelle" id={`${id}-libelle`}>{libelle}</span>
      <input
        id={id}
        className="fichier-cache"
        type="file"
        accept={accept}
        onChange={onChange}
        disabled={disabled}
        aria-labelledby={`${id}-libelle`}
      />
      <label htmlFor={id} className={nomFichier ? 'tuile-fichier tuile-fichier-choisi' : 'tuile-fichier'}>
        <Icone nom={nomFichier ? 'coche-ronde' : 'fichier'} className="tuile-fichier-icone" />
        <span className="tuile-fichier-texte">
          <strong>{nomFichier || 'Choisir un fichier'}</strong>
          <span className="mention">{nomFichier ? 'Toucher pour en choisir un autre' : 'CSV, 2 Mo au plus'}</span>
        </span>
      </label>
      {aide && <span className="champ-message">{aide}</span>}
    </div>
  )
}
