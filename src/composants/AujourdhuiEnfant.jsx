// Bloc « Aujourd'hui » de la carte enfant (parent) : le repas du jour en une ligne (plat, passage, servi ou non) et la semaine en 5 pastilles.
import { dateDuJour, formaterCreneau, formaterJourCourt, formaterNumeroJour, joursOuvresDeLaSemaine, numeroJourSemaine } from '../lib/formatage'
import Icone from './Icone'

// Repas d'un jour : le servi passe avant le réservé, les annulés ne comptent pas
function repasDuJour(repas, jour) {
  const actifs = repas.filter((ligne) => ligne.menus.jour === jour && ligne.statut !== 'annulee')
  return actifs.find((ligne) => ligne.statut === 'servie') || actifs[0] || null
}

// État d'une pastille : servi (vert), réservé à venir (safran), réservé mais pas retiré, ou rien
function etatDuJour(ligne, jour, aujourdhui) {
  if (!ligne) return { classe: 'pastille-jour', libelle: 'pas de repas' }
  if (ligne.statut === 'servie') return { classe: 'pastille-jour pastille-servi', libelle: 'servi' }
  if (jour < aujourdhui) return { classe: 'pastille-jour pastille-manque', libelle: 'réservé, pas retiré' }
  return { classe: 'pastille-jour pastille-reserve', libelle: 'réservé' }
}

export default function AujourdhuiEnfant({ repas, prenom, chargement }) {
  const aujourdhui = dateDuJour()
  const weekEnd = [0, 6].includes(numeroJourSemaine(aujourdhui))
  const semaine = joursOuvresDeLaSemaine(aujourdhui)
  const duJour = weekEnd ? null : repasDuJour(repas, aujourdhui)

  let titre = `Pas de repas réservé aujourd’hui`
  let detail = `${prenom} réserve jusqu’à la veille 18 h.`
  let icone = 'a-table'
  let classe = 'aujourdhui-enfant'
  if (weekEnd) {
    titre = 'Pas de service aujourd’hui'
    detail = 'Voici sa semaine prochaine.'
  } else if (duJour?.statut === 'servie') {
    titre = duJour.menus.plat
    detail = `Servi aujourd’hui${duJour.alternative ? ' · plat de remplacement' : ''}`
    icone = 'coche'
    classe = 'aujourdhui-enfant aujourdhui-servi'
  } else if (duJour) {
    titre = duJour.menus.plat
    detail = duJour.creneau ? `Réservé · passage à ${formaterCreneau(duJour.creneau)}` : 'Réservé pour aujourd’hui'
    icone = 'horloge'
    classe = 'aujourdhui-enfant aujourdhui-reserve'
  }

  if (chargement) {
    return <div className="squelette squelette-ligne" aria-label="Chargement du repas du jour…" />
  }

  return (
    <section className={classe} aria-label={`Aujourd’hui pour ${prenom}`}>
      <div className="aujourdhui-ligne">
        <span className="aujourdhui-icone" aria-hidden="true">
          <Icone nom={icone} />
        </span>
        <p className="aujourdhui-texte">
          <span className="surtitre">Aujourd’hui</span>
          <strong>{titre}</strong>
          <span className="mention">{detail}</span>
        </p>
      </div>

      <ol className="semaine-pastilles" aria-label="Sa semaine">
        {semaine.map((jour) => {
          const etat = etatDuJour(repasDuJour(repas, jour), jour, aujourdhui)
          return (
            <li key={jour} className={jour === aujourdhui ? `${etat.classe} pastille-aujourdhui` : etat.classe}>
              <span className="pastille-jour-nom">{formaterJourCourt(jour)}</span>
              <span className="pastille-jour-rond" aria-hidden="true">
                {etat.libelle === 'servi' ? <Icone nom="coche" /> : formaterNumeroJour(jour)}
              </span>
              <span className="masque-visuel">{etat.libelle}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
