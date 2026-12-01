// Graphique en barres « Réservés, puis savourés. » : repas réservés (safran) et servis (feuille) par jour de service, avec recharts.
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formaterDate, formaterJourMois, formaterNombre } from '../lib/formatage'
import { t } from '../lib/langue'

// Bulle affichée au toucher ou au survol d'un jour
function BulleJour({ active, payload, label }) {
  if (!active || !payload?.length) return null
  const { reserves, servis } = payload[0].payload
  return (
    <div className="graphique-bulle">
      <strong>{formaterDate(label)}</strong>
      <span><span className="point point-safran" aria-hidden="true" /> {t('{nombre} réservés', { nombre: formaterNombre(reserves) })}</span>
      <span><span className="point point-feuille" aria-hidden="true" /> {t('{nombre} servis', { nombre: formaterNombre(servis) })}</span>
      <span className="mention">{t('{nombre} non venus', { nombre: formaterNombre(reserves - servis) })}</span>
    </div>
  )
}

export default function GraphiqueService({ jours }) {
  return (
    <div className="graphique-service">
      <div className="graphique-legende" aria-hidden="true">
        <span className="pilule-legende"><span className="point point-safran" /> {t('Réservés')}</span>
        <span className="pilule-legende"><span className="point point-feuille" /> {t('Servis')}</span>
      </div>

      <div className="graphique-zone" role="img" aria-label={t('Repas réservés et servis sur {nombre} jours de service', { nombre: jours.length })}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={jours} barGap={1} barCategoryGap="14%" margin={{ top: 8, right: 0, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} className="graphique-grille" />
            <XAxis dataKey="jour" tickFormatter={formaterJourMois} tickLine={false} axisLine={false} minTickGap={14} />
            <YAxis tickLine={false} axisLine={false} width={46} allowDecimals={false} />
            <Tooltip content={<BulleJour />} cursor={{ className: 'graphique-curseur' }} />
            <Bar dataKey="reserves" name={t('Réservés')} className="barres-reserves" radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="servis" name={t('Servis')} className="barres-servis" radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Les mêmes chiffres en texte, pour les lecteurs d'écran */}
      <div className="masque-visuel">
        <table>
          <caption>{t('Repas réservés et servis par jour')}</caption>
          <thead>
            <tr><th scope="col">{t('Jour')}</th><th scope="col">{t('Réservés')}</th><th scope="col">{t('Servis')}</th></tr>
          </thead>
          <tbody>
            {jours.map((jour) => (
              <tr key={jour.jour}><td>{formaterDate(jour.jour)}</td><td>{jour.reserves}</td><td>{jour.servis}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
