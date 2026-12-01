// Zone de scan du comptoir : la caméra qui lit le QR, ou, si le scan est impossible ici, la raison en clair et le retour au code.
import ScannerQr from './ScannerQr'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function ZoneScan({ raison, actif, derniereLecture, onJeton, onImpossible, onTaperCode }) {
  if (!raison) {
    return <ScannerQr actif={actif} derniereLecture={derniereLecture} onJeton={onJeton} onImpossible={onImpossible} />
  }
  return (
    <div className="pile">
      <div className="alerte alerte-info" role="status">
        <Icone nom="qr" />
        <div>
          <strong>{t('Scan indisponible sur cet appareil')}</strong>
          <p>{t(raison)}</p>
        </div>
      </div>
      <button type="button" className="btn btn-secondaire" onClick={onTaperCode}>
        <Icone nom="clavier" />
        {t('Taper le code à la place')}
      </button>
    </div>
  )
}
