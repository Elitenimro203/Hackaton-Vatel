// Guichet du comptoir : gros bouton « Scanner un ticket » (QR) en premier, sinon champ « Code de retrait » servi dès le 4e chiffre, et grand résultat à côté.
import { useCallback, useEffect, useRef, useState } from 'react'
import { raisonScanIndisponible } from '../lib/qr'
import ResultatService from './ResultatService'
import ZoneScan from './ZoneScan'
import Icone from './Icone'

export default function GuichetRetrait({ resultat, numeroResultat, enCours, onServir, onScan }) {
  const [code, setCode] = useState('')
  const [scanOuvert, setScanOuvert] = useState(false)
  const [raisonSansScan, setRaisonSansScan] = useState(raisonScanIndisponible)
  const champ = useRef(null)
  const derniereLecture = useRef({ jeton: null, moment: 0 })
  // Fonction stable pour le scanner (sinon la caméra se relancerait à chaque mise à jour de l'écran)
  const dernierOnScan = useRef(onScan)
  useEffect(() => {
    dernierOnScan.current = onScan
  }, [onScan])
  const scanner = useCallback((jeton) => dernierOnScan.current(jeton), [])

  async function envoyer(codeAEnvoyer) {
    if (codeAEnvoyer.length !== 4 || enCours) return
    await onServir(codeAEnvoyer)
    setCode('')
    champ.current?.focus()
  }

  // On garde seulement les chiffres (« CJ · 0812 » collé devient « 0812 ») et on sert au 4e chiffre
  function changerCode(evenement) {
    const chiffres = evenement.target.value.replace(/\D/g, '').slice(-4)
    setCode(chiffres)
    if (chiffres.length === 4) envoyer(chiffres)
  }

  function valider(evenement) {
    evenement.preventDefault()
    envoyer(code)
  }

  return (
    <section className="carte guichet" aria-label="Passage au comptoir">
      <form className="guichet-formulaire pile" onSubmit={valider}>
        <button type="button" className={scanOuvert ? 'btn btn-secondaire' : 'btn'} aria-expanded={scanOuvert} onClick={() => setScanOuvert(!scanOuvert)}>
          <Icone nom={scanOuvert ? 'clavier' : 'qr'} />
          {scanOuvert ? 'Fermer le scanner' : 'Scanner un ticket'}
        </button>
        {scanOuvert && (
          <ZoneScan
            raison={raisonSansScan}
            actif={!enCours}
            derniereLecture={derniereLecture}
            onJeton={scanner}
            onImpossible={setRaisonSansScan}
            onTaperCode={() => {
              setScanOuvert(false)
              champ.current?.focus()
            }}
          />
        )}
        <div className="champ champ-code">
          <label htmlFor="code-retrait">Code de retrait</label>
          <input
            ref={champ}
            id="code-retrait"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="····"
            value={code}
            onChange={changerCode}
            aria-describedby="code-retrait-aide"
          />
          <p id="code-retrait-aide" className="champ-message">
            Tape les 4 chiffres du ticket CJ : le repas est servi tout de suite.
          </p>
        </div>
        <button type="submit" className="btn btn-secondaire" disabled={enCours || code.length !== 4}>
          {enCours ? 'Vérification…' : 'Servir ce ticket'}
        </button>
      </form>

      <ResultatService key={numeroResultat} resultat={resultat} />
    </section>
  )
}
