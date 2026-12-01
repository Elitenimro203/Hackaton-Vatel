// Langue de l'interface élève, parent et connexion : français par défaut, anglais en option, choix gardé sur le téléphone.
// t('Texte en français', { valeur }) renvoie la traduction anglaise (src/lib/traductions.js) quand l'anglais est choisi.
import { useSyncExternalStore } from 'react'
import { ANGLAIS } from './traductions'

const CLE_STOCKAGE = 'cantijuste-langue'
const abonnes = new Set()

function lireLangueGardee() {
  try {
    return localStorage.getItem(CLE_STOCKAGE) === 'en' ? 'en' : 'fr'
  } catch {
    return 'fr'
  }
}

let langueChoisie = lireLangueGardee()
// Admin et comptoir restent en français, quelle que soit la langue choisie à l'accueil
let francaisImpose = false
document.documentElement.lang = langueChoisie

export function langueCourante() {
  return francaisImpose ? 'fr' : langueChoisie
}

// Appelé par App selon le rôle connecté, avant de dessiner l'écran
export function imposerFrancais(impose) {
  francaisImpose = impose
  document.documentElement.lang = langueCourante()
}

// « fr-FR » ou « en-GB » pour les dates et les nombres
export function localeCourante() {
  return langueCourante() === 'en' ? 'en-GB' : 'fr-FR'
}

export function changerLangue(langue) {
  langueChoisie = langue === 'en' ? 'en' : 'fr'
  document.documentElement.lang = langueCourante()
  try {
    localStorage.setItem(CLE_STOCKAGE, langueChoisie)
  } catch {
    // Navigation privée : le choix vaut pour la visite seulement
  }
  abonnes.forEach((prevenir) => prevenir())
}

function sAbonner(prevenir) {
  abonnes.add(prevenir)
  return () => abonnes.delete(prevenir)
}

// À appeler une fois dans App : tout l'écran se redessine quand la langue change
export function useLangue() {
  return useSyncExternalStore(sAbonner, langueCourante)
}

// Traduit un texte écrit en français ; {nom} est remplacé par valeurs.nom. Sans traduction connue, le français reste.
export function t(texte, valeurs) {
  const modele = langueCourante() === 'en' ? ANGLAIS[texte] ?? texte : texte
  if (!valeurs) return modele
  return modele.replace(/\{(\w+)\}/g, (morceau, cle) => (cle in valeurs ? String(valeurs[cle]) : morceau))
}
