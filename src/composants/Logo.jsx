// Logo en haut des écrans : celui du client quand la marque blanche en donne un, sinon « CantiJuste » (avec monogramme en Maison et Palace) ; surtitre facultatif.
import { LOGO_ETABLISSEMENT, NOM_ETABLISSEMENT, THEME } from '../lib/etablissement'

export default function Logo({ surtitre, className = '' }) {
  return (
    <div className={`logo ${className}`.trim()}>
      {LOGO_ETABLISSEMENT ? (
        <img className="logo-client" src={LOGO_ETABLISSEMENT} alt={NOM_ETABLISSEMENT} />
      ) : THEME === 'appetit' ? (
        <>
          Canti<em>Juste</em>
        </>
      ) : (
        <span className="logo-marque">
          <span className="logo-monogramme" aria-hidden="true">
            CJ
          </span>
          CantiJuste
        </span>
      )}
      {surtitre && <span className="surtitre">{surtitre}</span>}
    </div>
  )
}
