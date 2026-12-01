// Inscription contrôlée (admin) : liste des élèves et employés fournie par l'établissement, import CSV, réglage et comptes hors liste.
import { supabase } from './supabaseClient'
import { traduireErreur } from './authentification'
import { ecrireCsv, lireCsv, telechargerCsv } from './csv'
import { avecNomPropre } from './formatage'
import { RESTAURANT_PERSONNEL } from './etablissement'

const NOMS_COLONNES = {
  email: ['email', 'e-mail', 'mail', 'courriel', 'adresse'],
  nom: ['nom', 'nom complet', 'prenom nom', 'eleve', 'employe'],
  type: ['type', 'type_usager', 'statut', 'categorie', 'tarif'],
}

function normaliserEntete(texte) {
  return texte.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
}

// Renvoie { controlee, inscrits, hors_liste: [{ nom, email, type_usager }], nombre_hors_liste } ou { erreur }
export async function chargerPointInscriptions() {
  const { data, error } = await supabase.rpc('point_inscriptions')
  if (error) return { erreur: traduireErreur(error) }
  return { ...data, hors_liste: (data.hors_liste || []).map(avecNomPropre) }
}

export async function chargerInscrits(recherche) {
  let requete = supabase.from('inscrits').select('email, nom, type_usager').order('nom').limit(50)
  // Les caractères réservés du filtre PostgREST sont retirés de la recherche
  const texte = recherche.trim().replace(/[%,()*]/g, '')
  if (texte) requete = requete.or(`email.ilike.%${texte}%,nom.ilike.%${texte}%`)
  const { data, error } = await requete
  return { inscrits: (data || []).map(avecNomPropre), erreur: error ? traduireErreur(error) : null }
}

// Renvoie { enregistres, rejetes: [{ ligne, raison }], tarifs_corriges } ou { erreur }
export async function enregistrerInscrits(lignes) {
  const { data, error } = await supabase.rpc('enregistrer_inscrits', { p_lignes: lignes })
  if (error) return { erreur: traduireErreur(error) }
  return data
}

export async function retirerInscrit(email) {
  const { error } = await supabase.rpc('retirer_inscrit', { p_email: email })
  return error ? traduireErreur(error) : null
}

export async function reglerInscriptionControlee(actif) {
  const { error } = await supabase.rpc('regler_inscription_controlee', { p_actif: actif })
  return error ? traduireErreur(error) : null
}

// Fichier de la scolarité ou des RH → [{ email, nom, type_usager }]. En-tête facultatif : sinon e-mail ; nom ; type.
export function preparerImportInscrits(texte) {
  const { lignes, tronque } = lireCsv(texte)
  if (lignes.length === 0) return { lignes: [], erreur: 'Le fichier est vide.', tronque: false }

  const entete = lignes[0].map(normaliserEntete)
  const trouver = (cle) => entete.findIndex((nom) => NOMS_COLONNES[cle].includes(nom))
  const indices = { email: trouver('email'), nom: trouver('nom'), type: trouver('type') }
  const aEntete = indices.email >= 0
  const colonnes = aEntete ? indices : { email: 0, nom: 1, type: 2 }
  const donnees = (aEntete ? lignes.slice(1) : lignes).filter((cellules) => cellules.some((cellule) => cellule.trim()))

  const resultat = donnees.map((cellules) => {
    const brut = (indice) => (indice >= 0 ? (cellules[indice] || '').trim() : '')
    return { email: brut(colonnes.email), nom: brut(colonnes.nom), type_usager: RESTAURANT_PERSONNEL ? 'employe' : brut(colonnes.type) || 'eleve' }
  })
  return { lignes: resultat, erreur: resultat.length === 0 ? 'Aucune ligne dans le fichier.' : null, tronque }
}

export function telechargerModeleInscrits() {
  const colonnes = [
    { titre: 'email', cle: 'email' },
    { titre: 'nom', cle: 'nom' },
    { titre: 'type', cle: 'type' },
  ]
  const exemples = RESTAURANT_PERSONNEL
    ? [
        { email: 'awa.kone@exemple.ci', nom: 'Awa Koné', type: 'employé' },
        { email: 'yao.brou@exemple.ci', nom: 'Yao Brou', type: 'employé' },
      ]
    : [
        { email: 'awa.kone@exemple.ci', nom: 'Awa Koné', type: 'élève' },
        { email: 'yao.brou@exemple.ci', nom: 'Yao Brou', type: 'employé' },
      ]
  telechargerCsv('modele_inscrits.csv', ecrireCsv(colonnes, exemples))
}
