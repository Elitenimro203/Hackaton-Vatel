// Code à montrer au comptoir en plein écran, comme le « Show to staff » des apps de retrait : fond clair, QR et code en très grand, prénom et plat ; l'écran reste allumé si le téléphone le permet.
import { useEffect } from 'react'
import { formaterCodeRetrait, formaterCreneau } from '../lib/formatage'
import QrTicket from './QrTicket'
import Icone from './Icone'
import { t } from '../lib/langue'

export default function CodeComptoir({ reservation, prenom, onFermer }) {
  // Écran allumé tant que le code est affiché (Wake Lock), touche Échap pour fermer
  useEffect(() => {
    let verrou = null
    navigator.wakeLock?.request('screen').then((obtenu) => { verrou = obtenu }).catch(() => {})
    const touche = (evenement) => evenement.key === 'Escape' && onFermer()
    window.addEventListener('keydown', touche)
    return () => {
      verrou?.release().catch(() => {})
      window.removeEventListener('keydown', touche)
    }
  }, [onFermer])

  return (
    <div className="code-comptoir" role="dialog" aria-modal="true" aria-label={t('Code à montrer au comptoir')}>
      <button type="button" className="code-comptoir-fermer" onClick={onFermer} aria-label={t('Fermer')}>
        <Icone nom="fermer" />
      </button>
      <span className="ticket-libelle">{t('Montre cet écran au comptoir')}</span>
      <strong className="code-comptoir-prenom">{prenom}</strong>
      <span className="code-comptoir-plat">{reservation.menus.plat}{reservation.creneau ? ` · ${formaterCreneau(reservation.creneau)}` : ''}</span>
      {reservation.jeton_retrait && <QrTicket jeton={reservation.jeton_retrait} />}
      <strong className="code-comptoir-numero">{formaterCodeRetrait(reservation.code_retrait)}</strong>
      <span className="ticket-secours">{t('Pas de réseau ? Donne simplement ce code.')}</span>
    </div>
  )
}
