// Barre d'onglets collée en bas de l'écran sur téléphone (en haut, au centre de l'en-tête, sur grand écran) : un bouton par onglet, l'actif en safran.
// idsPlus (facultatif) : onglets rangés derrière un bouton « Plus » qui ouvre une feuille, pour garder 5 boutons au plus en bas.
import { useState } from 'react'
import Icone from './Icone'
import { useToucheEchap } from '../lib/useToucheEchap'
import { t } from '../lib/langue'

function BoutonOnglet({ onglet, estActif, onClick }) {
  return (
    <button
      type="button"
      className={estActif ? 'onglet actif' : 'onglet'}
      aria-current={estActif ? 'page' : undefined}
      onClick={onClick}
    >
      <Icone nom={onglet.icone} className="onglet-icone" />
      <span className="onglet-libelle">{t(onglet.libelle)}</span>
    </button>
  )
}

export default function BarreOnglets({ onglets, ongletActif, onChoisir, idsPlus = [] }) {
  const [plusOuvert, setPlusOuvert] = useState(false)
  const visibles = onglets.filter((onglet) => !idsPlus.includes(onglet.id))
  const ranges = onglets.filter((onglet) => idsPlus.includes(onglet.id))
  const actifDansPlus = ranges.some((onglet) => onglet.id === ongletActif)
  const ongletPlus = ranges.find((onglet) => onglet.id === ongletActif)

  useToucheEchap(plusOuvert ? () => setPlusOuvert(false) : null)

  function choisir(idOnglet) {
    setPlusOuvert(false)
    onChoisir(idOnglet)
  }

  return (
    <>
      <nav className="onglets" aria-label={t('Navigation principale')}>
        {visibles.map((onglet) => (
          <BoutonOnglet key={onglet.id} onglet={onglet} estActif={onglet.id === ongletActif} onClick={() => choisir(onglet.id)} />
        ))}
        {ranges.length > 0 && (
          <BoutonOnglet
            onglet={ongletPlus || { icone: 'plus-onglets', libelle: 'Plus' }}
            estActif={actifDansPlus}
            onClick={() => setPlusOuvert(true)}
          />
        )}
      </nav>

      {plusOuvert && (
        <div className="voile" onClick={(e) => e.target === e.currentTarget && setPlusOuvert(false)}>
          <div className="fenetre-bas pile feuille-plus" role="dialog" aria-modal="true" aria-label={t('Autres onglets')}>
            {ranges.map((onglet) => (
              <button
                key={onglet.id}
                type="button"
                className={onglet.id === ongletActif ? 'ligne-plus actif' : 'ligne-plus'}
                aria-current={onglet.id === ongletActif ? 'page' : undefined}
                onClick={() => choisir(onglet.id)}
              >
                <Icone nom={onglet.icone} />
                <span>{t(onglet.libelle)}</span>
                <Icone nom="suivant" className="ligne-plus-fleche" />
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
