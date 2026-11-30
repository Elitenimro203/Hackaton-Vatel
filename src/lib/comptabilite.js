// Export comptable (admin) : journal des opérations, synthèse avec encaissements Mobile Money et relevé des repas des employés, en CSV pour Excel.
import { supabase } from './supabaseClient'
import { traduireErreur } from './authentification'
import { ecrireCsv, telechargerCsv } from './csv'
import { avecNomPropre } from './formatage'

const FUSEAU = 'Africa/Abidjan'

// « 2026-11 » → { debut: '2026-11-01', fin: '2026-12-01' } (fin exclue, comme dans les fonctions SQL)
export function periodeDuMois(moisIso) {
  const [annee, mois] = moisIso.split('-').map(Number)
  const suivant = mois === 12 ? `${annee + 1}-01` : `${annee}-${String(mois + 1).padStart(2, '0')}`
  return { debut: `${moisIso}-01`, fin: `${suivant}-01` }
}

export function moisEnCours() {
  return new Date().toLocaleDateString('en-CA', { timeZone: FUSEAU }).slice(0, 7)
}

// Dates et heures au format qu'Excel reconnaît en français (30/11/2026 et 12:05)
function dateExcel(horodatage) {
  return new Date(horodatage).toLocaleDateString('fr-FR', { timeZone: FUSEAU })
}

function heureExcel(horodatage) {
  return new Date(horodatage).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: FUSEAU })
}

const COLONNES_JOURNAL = [
  { titre: 'Date', cle: 'date' },
  { titre: 'Heure', cle: 'heure' },
  { titre: 'Compte', cle: 'compte' },
  { titre: 'E-mail', cle: 'email' },
  { titre: 'Tarif', cle: 'tarif' },
  { titre: 'Catégorie', cle: 'categorie' },
  { titre: 'Libellé', cle: 'libelle' },
  { titre: 'Encaissement (FCFA)', cle: 'credit' },
  { titre: 'Consommation (FCFA)', cle: 'debit' },
]

const COLONNES_SYNTHESE = [
  { titre: 'Rubrique', cle: 'rubrique' },
  { titre: 'Nombre', cle: 'nombre' },
  { titre: 'Montant (FCFA)', cle: 'montant' },
]

const COLONNES_EMPLOYES = [
  { titre: 'Employé', cle: 'nom' },
  { titre: 'E-mail', cle: 'email' },
  { titre: 'Repas réservés', cle: 'repas' },
  { titre: 'Repas servis', cle: 'servis' },
  { titre: 'Montant (FCFA)', cle: 'montant' },
]

// Chaque export renvoie { nombre } (lignes écrites) ou { erreur }
export async function exporterJournal(moisIso) {
  const { debut, fin } = periodeDuMois(moisIso)
  const { data, error } = await supabase.rpc('journal_comptable', { p_debut: debut, p_fin: fin })
  if (error) return { erreur: traduireErreur(error) }
  if (!data || data.length === 0) return { erreur: 'Aucune opération sur ce mois.' }

  const lignes = data.map((ligne) => ({
    ...ligne,
    compte: avecNomPropre({ nom: ligne.compte }).nom,
    date: dateExcel(ligne.date_heure),
    heure: heureExcel(ligne.date_heure),
    credit: ligne.montant > 0 ? ligne.montant : '',
    debit: ligne.montant < 0 ? -ligne.montant : '',
  }))
  telechargerCsv(`journal_${moisIso}.csv`, ecrireCsv(COLONNES_JOURNAL, lignes))
  return { nombre: lignes.length }
}

export async function exporterSynthese(moisIso) {
  const { debut, fin } = periodeDuMois(moisIso)
  const { data, error } = await supabase.rpc('synthese_comptable', { p_debut: debut, p_fin: fin })
  if (error) return { erreur: traduireErreur(error) }

  const lignes = [
    { rubrique: 'Avances des convives en début de mois', nombre: '', montant: data.avances_ouverture },
    ...data.categories.map((ligne) => ({ rubrique: ligne.categorie, nombre: ligne.nombre, montant: ligne.total })),
    { rubrique: 'Avances des convives en fin de mois', nombre: '', montant: data.avances_cloture },
    { rubrique: '', nombre: '', montant: '' },
    { rubrique: 'Encaissements en ligne confirmés (à rapprocher du relevé CinetPay)', nombre: '', montant: '' },
    ...data.encaissements_en_ligne.map((ligne) => ({ rubrique: `  ${ligne.operateur}`, nombre: ligne.nombre, montant: ligne.total })),
    { rubrique: 'Paiements en ligne refusés', nombre: data.paiements_echoues, montant: '' },
    { rubrique: 'Paiements en ligne encore en attente', nombre: data.paiements_en_attente, montant: '' },
  ]
  telechargerCsv(`synthese_${moisIso}.csv`, ecrireCsv(COLONNES_SYNTHESE, lignes))
  return { nombre: lignes.length }
}

export async function exporterReleveEmployes(moisIso) {
  const { debut, fin } = periodeDuMois(moisIso)
  const { data, error } = await supabase.rpc('releve_employes', { p_debut: debut, p_fin: fin })
  if (error) return { erreur: traduireErreur(error) }
  if (!data || data.length === 0) return { erreur: 'Aucun repas d’employé sur ce mois.' }

  const lignes = data.map(avecNomPropre)
  const total = lignes.reduce(
    (somme, ligne) => ({ repas: somme.repas + ligne.repas, servis: somme.servis + ligne.servis, montant: somme.montant + ligne.montant }),
    { repas: 0, servis: 0, montant: 0 },
  )
  lignes.push({ nom: 'Total', email: '', ...total })
  telechargerCsv(`releve_employes_${moisIso}.csv`, ecrireCsv(COLONNES_EMPLOYES, lignes))
  return { nombre: data.length }
}
