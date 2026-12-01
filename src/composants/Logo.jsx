// Logo en haut des écrans : celui du client quand la marque blanche en donne un, sinon « CantiJuste » ; surtitre facultatif.
import { LOGO_ETABLISSEMENT, NOM_ETABLISSEMENT } from '../lib/etablissement'

export default function Logo({ surtitre, className = '' }) {
  return (
    <div className={`logo ${className}`.trim()}>
      {LOGO_ETABLISSEMENT ? (
        <img className="logo-client" src={LOGO_ETABLISSEMENT} alt={NOM_ETABLISSEMENT} />
      ) : (
        <>
          Canti<em>Juste</em>
        </>
      )}
      {surtitre && <span className="surtitre">{surtitre}</span>}
    </div>
  )
}
