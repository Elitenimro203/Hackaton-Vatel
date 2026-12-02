// Appels Supabase des stocks (admin) : besoins d'un jour, produits, fournisseurs, livraisons, inventaires, bon de commande et recette d'un menu.
import { supabase } from './supabaseClient'
import { traduireErreur } from './authentification'

// Besoins en ingrédients d'un jour de service (jour vide = prochain jour de service), comparés au stock.
// Renvoie { besoins, erreur } ; chaque ligne : { ingredient_id, nom, unite, quantite, seuil, besoin, manque, statut, jour, repas }
export async function chargerBesoins(jour = null) {
  const { data, error } = await supabase.rpc('besoins_stock', { p_jour: jour })
  return { besoins: data || [], erreur: error ? traduireErreur(error) : null }
}

// Les produits avec leur fournisseur habituel et leur dernier prix (FCFA par unité)
export async function chargerProduits() {
  const { data, error } = await supabase
    .from('ingredients')
    .select('id, nom, unite, quantite, seuil, fournisseur_id, prix_unitaire')
    .order('nom', { ascending: true })
  return { produits: data || [], erreur: error ? traduireErreur(error) : null }
}

// Les fournisseurs, par ordre alphabétique
export async function chargerFournisseurs() {
  const { data, error } = await supabase.from('fournisseurs').select('id, nom, telephone, passage').order('nom', { ascending: true })
  return { fournisseurs: data || [], erreur: error ? traduireErreur(error) : null }
}

// Les dernières livraisons, avec leur fournisseur et leurs lignes, la plus récente d'abord
export async function chargerLivraisons(limite = 30) {
  const { data, error } = await supabase
    .from('livraisons')
    .select('id, recue_le, montant, fournisseur_id, fournisseurs(nom), mouvements_stock(quantite, ingredients(nom, unite))')
    .order('recue_le', { ascending: false })
    .order('id', { ascending: false })
    .limit(limite)
  return { livraisons: data || [], erreur: error ? traduireErreur(error) : null }
}

// Les derniers inventaires de contrôle, le plus récent d'abord
export async function chargerInventaires(limite = 5) {
  const { data, error } = await supabase
    .from('inventaires')
    .select('id, cree_le, ecart_valeur, produits, ecarts')
    .order('cree_le', { ascending: false })
    .limit(limite)
  return { inventaires: data || [], erreur: error ? traduireErreur(error) : null }
}

// Appel d'une fonction qui répond { ok, message, ... } : renvoie { erreur, resultat }
async function appelerFonction(nom, parametres) {
  const { data, error } = await supabase.rpc(nom, parametres)
  if (error) return { erreur: traduireErreur(error), resultat: null }
  if (!data?.ok) return { erreur: data?.message || 'L’opération n’a pas abouti.', resultat: null }
  return { erreur: null, resultat: data }
}

// Lit une quantité saisie (« 1,5 » ou « 1.5 ») ; renvoie NaN si la saisie est vide ou invalide
export function lireQuantite(saisie) {
  const texte = String(saisie ?? '').trim().replace(',', '.')
  return texte === '' ? NaN : Number(texte)
}

// Crée ou modifie un fournisseur. Renvoie { erreur, resultat } (resultat.id = son identifiant).
export function enregistrerFournisseur({ id = null, nom, telephone, passage }) {
  return appelerFonction('enregistrer_fournisseur', { p_id: id, p_nom: nom, p_telephone: telephone, p_passage: passage })
}

// Crée un produit avec sa réserve de départ. Renvoie { erreur, resultat }.
export function creerProduit({ nom, unite, seuil, quantite, fournisseurId }) {
  return appelerFonction('creer_produit', {
    p_nom: nom,
    p_unite: unite,
    p_seuil: seuil,
    p_quantite: quantite,
    p_fournisseur_id: fournisseurId || null,
  })
}

// Modifie le seuil d'alerte et le fournisseur habituel d'un produit. Renvoie { erreur, resultat }.
export function modifierProduit({ id, seuil, fournisseurId }) {
  return appelerFonction('modifier_produit', { p_id: id, p_seuil: seuil, p_fournisseur_id: fournisseurId || null })
}

// Enregistre une livraison : lignes = [{ ingredient_id, quantite, prix_unitaire? }]. Renvoie { erreur, resultat }.
export function enregistrerLivraison(fournisseurId, lignes, montant) {
  return appelerFonction('enregistrer_livraison', { p_fournisseur_id: fournisseurId || null, p_lignes: lignes, p_montant: montant })
}

// Enregistre un inventaire : lignes = [{ ingredient_id, compte, motif? }]. Renvoie { erreur, resultat } (resultat.valeur = écart en FCFA).
export function enregistrerInventaire(lignes) {
  return appelerFonction('enregistrer_inventaire', { p_lignes: lignes })
}

// Motifs possibles d'un écart d'inventaire (les mêmes que dans la base)
export const MOTIFS_ECART = ['Perte', 'Casse', 'Abîmé', 'Erreur de saisie', 'Autre']

// Bon de commande : pour chaque produit qui ne couvre pas le besoin ou passe sous son seuil, la quantité à commander
// (de quoi servir les réservations et retrouver le seuil), rangée par fournisseur. Renvoie [{ fournisseur, lignes }].
export function preparerBonDeCommande(besoins, produits, fournisseurs) {
  const produitsParId = new Map(produits.map((produit) => [produit.id, produit]))
  const groupes = new Map()
  for (const ligne of besoins) {
    if (ligne.statut === 'ok') continue
    const produit = produitsParId.get(ligne.ingredient_id)
    const aCommander = Math.ceil(Math.max(Number(ligne.besoin) + Number(ligne.seuil) - Number(ligne.quantite), 0))
    if (aCommander <= 0) continue
    const idFournisseur = produit?.fournisseur_id ?? null
    if (!groupes.has(idFournisseur)) {
      groupes.set(idFournisseur, { fournisseur: fournisseurs.find((f) => f.id === idFournisseur) || null, lignes: [] })
    }
    groupes.get(idFournisseur).lignes.push({ ...ligne, aCommander })
  }
  // Les fournisseurs connus d'abord, par nom ; « sans fournisseur » en dernier
  return [...groupes.values()].sort((a, b) => {
    if (!a.fournisseur) return 1
    if (!b.fournisseur) return -1
    return a.fournisseur.nom.localeCompare(b.fournisseur.nom, 'fr')
  })
}

// Dépenses du mois en cours par fournisseur, d'après les montants des factures : Map(idFournisseur → FCFA)
export function depensesDuMois(livraisons, moisIso) {
  const depenses = new Map()
  for (const livraison of livraisons) {
    if (!livraison.recue_le?.startsWith(moisIso) || !livraison.montant) continue
    depenses.set(livraison.fournisseur_id, (depenses.get(livraison.fournisseur_id) || 0) + livraison.montant)
  }
  return depenses
}

// Tous les ingrédients, pour le choix dans la recette d'un menu
export async function chargerIngredients() {
  const { data, error } = await supabase.from('ingredients').select('id, nom, unite').order('nom', { ascending: true })
  return { ingredients: data || [], erreur: error ? traduireErreur(error) : null }
}

// La recette d'un menu : lignes { ingredient_id, quantite } (quantité en texte pour le champ de saisie)
export async function chargerRecette(idMenu) {
  const { data, error } = await supabase
    .from('ingredients_par_menu')
    .select('ingredient_id, quantite_par_repas')
    .eq('menu_id', idMenu)
  return {
    lignes: (data || []).map((ligne) => ({ ingredient_id: ligne.ingredient_id, quantite: String(ligne.quantite_par_repas) })),
    erreur: error ? traduireErreur(error) : null,
  }
}

// Vérifie la saisie de la recette (quantités positives, un seul ingrédient par ligne) et la prépare pour la base.
// Renvoie { erreur, lignes }.
export function preparerRecette(lignes) {
  const preparees = []
  for (const ligne of lignes) {
    if (!ligne.ingredient_id) continue
    const quantite = Number(String(ligne.quantite).replace(',', '.'))
    if (!(quantite > 0) || quantite > 1000) return { erreur: 'Vérifiez les quantités de la recette.', lignes: [] }
    preparees.push({ ingredient_id: Number(ligne.ingredient_id), quantite })
  }
  const identifiants = new Set(preparees.map((ligne) => ligne.ingredient_id))
  if (identifiants.size !== preparees.length) return { erreur: 'Un ingrédient ne peut apparaître qu’une fois dans la recette.', lignes: [] }
  return { erreur: null, lignes: preparees }
}

// Remplace la recette d'un menu. Renvoie null si c'est fait, sinon le message d'erreur.
export async function enregistrerRecette(idMenu, lignes) {
  const { data, error } = await supabase.rpc('enregistrer_recette', { p_menu_id: idMenu, p_lignes: lignes })
  if (error) return traduireErreur(error)
  return data === 'ok' ? null : data
}
