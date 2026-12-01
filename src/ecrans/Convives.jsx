// Onglet Convives du rôle cantine : allergies à surveiller et liste des tickets du jour, en consultation (on sert depuis le Comptoir).
import { useCallback, useEffect, useState } from 'react'
import { chargerAllergiesDuJour } from '../lib/allergies'
import { chargerCommandesDuJour } from '../lib/service'
import { dateDuJour } from '../lib/formatage'
import { useTempsReel } from '../lib/useTempsReel'
import CarteAllergiesDuJour from '../composants/CarteAllergiesDuJour'
import ListeConvives from '../composants/ListeConvives'
import Vide from '../composants/Vide'
import '../commandes.css'
import { MOTS } from '../lib/etablissement'
import { t } from '../lib/langue'

export default function Convives() {
  const aujourdhui = dateDuJour()
  const [commandes, setCommandes] = useState([])
  const [allergies, setAllergies] = useState([])

  const charger = useCallback(async () => {
    const [resultatCommandes, resultatAllergies] = await Promise.all([
      chargerCommandesDuJour(aujourdhui),
      chargerAllergiesDuJour(aujourdhui),
    ])
    setCommandes(resultatCommandes.commandes)
    setAllergies(resultatAllergies.lignes)
  }, [aujourdhui])

  useEffect(() => {
    charger()
  }, [charger])

  useTempsReel('reservations', charger)

  return (
    <section className="pile">
      <div>
        <h1 className="admin-titre">{t('Les convives du jour')}</h1>
        <p className="aide">{t('Qui vient, quel plat, et qui surveiller avant de servir.')}</p>
      </div>
      {commandes.length === 0 && allergies.length === 0 ? (
        // Rien aujourd'hui : un seul état vide, pas deux blocs vides empilés
        <div className="carte">
          <Vide
            icone="a-table"
            titre={t('Aucune réservation aujourd’hui')}
            texte={t('Les {convives} réservent jusqu’à la veille 18 h. La liste et les allergies à surveiller s’afficheront ici.', { convives: t(MOTS.convives) })}
          />
        </div>
      ) : (
        <>
          <CarteAllergiesDuJour lignes={allergies} jour={aujourdhui} estAujourdhui />
          <ListeConvives
            commandes={commandes}
            peutServir={false}
            codeEnCours={null}
            onServir={() => {}}
            titre={t('Tous les tickets')}
            aide={t('Pour remettre un repas, tape son code dans l’onglet Comptoir.')}
          />
        </>
      )}
    </section>
  )
}
