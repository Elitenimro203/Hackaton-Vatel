// Zone de scan du comptoir : la caméra qui lit le QR, ou, si le scan est impossible ici, la raison en clair et le retour au code.
import ScannerQr from './ScannerQr'
import Icone from './Icone'

export default function ZoneScan({ raison, actif, derniereLecture, onJeton, onImpossible, onTaperCode }) {
  if (!raison) {
    return <ScannerQr actif={actif} derniereLecture={derniereLecture} onJeton={onJeton} onImpossible={onImpossible} />
  }
  return (
    <div className="pile">
      <div className="alerte alerte-info" role="status">
        <Icone nom="qr" />
        <div>
          <strong>Scan indisponible sur cet appareil</strong>
          <p>{raison}</p>
        </div>
      </div>
      <button type="button" className="btn btn-secondaire" onClick={onTaperCode}>
        <Icone nom="clavier" />
        Taper le code à la place
      </button>
    </div>
  )
}
