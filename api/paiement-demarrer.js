// Fonction serveur : démarre une recharge Mobile Money réelle. Crée le paiement en attente (règles vérifiées en SQL),
// puis la transaction chez CinetPay, et renvoie l'adresse de la page de paiement où le navigateur est redirigé.
import {
  adresseAppli,
  clientSupabase,
  creerTransaction,
  ErreurHttp,
  jetonDeLaRequete,
  lireCorps,
  marquerEchoue,
  repondreErreur,
} from './_cinetpay.js'
import { etablissementDeLaRequete } from './_etablissement.js'

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') throw new ErreurHttp(405, 'Méthode non autorisée : utilise POST.')
    const reglages = etablissementDeLaRequete(req)
    const jeton = jetonDeLaRequete(req)
    const corps = lireCorps(req)
    const numero = String(corps.numero ?? '').replace(/\D/g, '').slice(0, 10)
    if (numero.length !== 10) throw new ErreurHttp(400, 'Numéro Mobile Money : 10 chiffres.')

    const { data: paiement, error } = await clientSupabase(reglages, jeton).rpc('demarrer_paiement', {
      p_eleve_id: corps.eleve_id,
      p_montant: Number(corps.montant),
      p_operateur: String(corps.operateur || ''),
    })
    if (error) throw new ErreurHttp(401, 'Session expirée : reconnecte-toi.')
    if (!paiement?.ok) throw new ErreurHttp(400, paiement?.message || 'Paiement refusé.')

    const [prenom, ...reste] = String(paiement.nom || 'Client').trim().split(/\s+/)
    const adresse = adresseAppli(reglages)
    try {
      const adressePaiement = await creerTransaction(reglages, {
        transaction_id: paiement.transaction_id,
        amount: paiement.montant,
        description: `Recharge cantine ${paiement.beneficiaire || ''}`.replace(/[#/$_&]/g, ' ').trim(),
        notify_url: `${adresse}/api/paiement-notification`,
        return_url: `${adresse}/?paiement=${paiement.transaction_id}`,
        customer_name: reste.join(' ') || prenom,
        customer_surname: prenom,
        customer_phone_number: numero,
        customer_email: paiement.email,
        customer_address: 'Abidjan',
        customer_city: 'Abidjan',
        customer_country: 'CI',
        customer_state: 'CI',
        customer_zip_code: '00225',
        lock_phone_number: false,
      })
      return res.status(200).json({ transaction_id: paiement.transaction_id, adresse_paiement: adressePaiement })
    } catch (erreur) {
      await marquerEchoue(reglages, paiement.transaction_id)
      throw erreur
    }
  } catch (erreur) {
    return repondreErreur(res, erreur, 'paiement-demarrer')
  }
}
