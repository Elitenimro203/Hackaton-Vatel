// Aperçu Insights en Appétit (maquette v2) : 3 chiffres, les thèmes en barres (un clic ouvre leurs avis) et ce que disent les convives.
import { partPourcent } from '../lib/statsInsights'
import { formaterNombre } from '../lib/formatage'
import { MOTS } from '../lib/etablissement'
import Vide from './Vide'

// Couleur de la barre d'un thème : piment si les avis négatifs dominent, safran s'ils pèsent, vert sinon
function classeJauge(theme) {
  const total = theme.positif + theme.neutre + theme.negatif
  const negatif = partPourcent(theme.negatif, total)
  if (negatif >= 50) return 'jauge jauge-rupture'
  if (negatif >= 25) return 'jauge jauge-bas'
  return 'jauge'
}

export default function InsightsApercu({ stats, themesTries, onOuvrirTheme, onImporter, onExporter, exportEnCours }) {
  const analyses = Math.max(0, stats.avis_total - stats.avis_sans_codage)
  // Thème à corriger en premier : celui qui reçoit le plus d'avis négatifs
  const aCorriger = [...themesTries].sort((a, b) => b.negatif - a.negatif)[0]
  const extraits = themesTries.filter((theme) => theme.extrait)

  return (
    <div className="pile pilotage-v2">
      <div className="insights-cartes-v2">
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">Note moyenne</span>
          <span className="chiffre-v2 chiffre-v2-safran">
            {stats.note_moyenne === null ? '—' : `${String(stats.note_moyenne).replace('.', ',')}/5`}
          </span>
          <span className="mention">{formaterNombre(stats.avis_total)} avis sur la période</span>
        </div>
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">Avis lus par l’IA</span>
          <span className="chiffre-v2">{formaterNombre(analyses)}</span>
          <span className="mention">
            classés en {themesTries.length} thème{themesTries.length > 1 ? 's' : ''}
            {stats.avis_sans_codage > 0 ? ` · ${stats.avis_sans_codage} à analyser` : ''}
          </span>
        </div>
        <div className="carte pilotage-carte-v2">
          <span className="surtitre">À corriger en premier</span>
          {aCorriger && aCorriger.negatif > 0 ? (
            <>
              <span className="chiffre-v2 chiffre-v2-piment">{aCorriger.libelle}</span>
              <span className="mention">{aCorriger.negatif} avis négatifs sur {aCorriger.avis}</span>
            </>
          ) : themesTries.length === 0 ? (
            <>
              <span className="chiffre-v2">—</span>
              <span className="mention">Analysez les avis pour le savoir.</span>
            </>
          ) : (
            <>
              <span className="chiffre-v2 chiffre-v2-feuille">Rien</span>
              <span className="mention">Aucun thème ne reçoit d’avis négatifs.</span>
            </>
          )}
        </div>
      </div>

      <div className="insights-grille-v2">
        <section className="carte insights-themes-v2" aria-labelledby="titre-themes-v2">
          <h2 id="titre-themes-v2" className="carte-titre">De quoi parlent les {MOTS.convives}</h2>
          {themesTries.length === 0 ? (
            <Vide
              icone="avis"
              titre="Aucun avis classé sur cette période."
              texte="Lancez « Analyser les nouveaux avis » : l’IA lit et classe chaque avis en quelques secondes."
            />
          ) : (
            <ul className="insights-themes-liste">
              {themesTries.map((theme) => (
                <li key={theme.code}>
                  <button type="button" className="insights-theme-ligne" onClick={() => onOuvrirTheme(theme)} aria-haspopup="dialog">
                    <span className="espace-entre">
                      <strong>{theme.libelle}</strong>
                      <span className="mention">{partPourcent(theme.avis, stats.avis_total)} % des avis</span>
                    </span>
                    <progress className={classeJauge(theme)} max={stats.avis_total || 1} value={theme.avis} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="carte insights-verbatims-v2" aria-labelledby="titre-verbatims-v2">
          <h2 id="titre-verbatims-v2" className="carte-titre">Ce qu’ils disent</h2>
          {extraits.length === 0 ? (
            <p className="aide">Les extraits apparaissent après l’analyse des avis.</p>
          ) : (
            <ul className="insights-verbatims-liste">
              {extraits.map((theme) => (
                <li key={theme.code}>
                  <q className="nom-plat">{theme.extrait}</q>
                  <span className="mention">{theme.libelle}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="insights-verbatims-pied">
            <button type="button" className="btn-lien" onClick={onImporter}>Importer un CSV</button>
            <button type="button" className="btn-lien" onClick={onExporter} disabled={exportEnCours}>
              {exportEnCours ? 'Préparation…' : 'Exporter vers le tableur'}
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
