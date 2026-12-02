// Les trois parcours qui font vivre la cantine, joués comme un vrai utilisateur sur une base de démonstration.
import { expect, test } from '@playwright/test'

// Code d'un ticket du jour à remettre au comptoir (préparé par supabase/tests/parcours_donnees.sql)
const CODE_COMPTOIR = process.env.CODE_COMPTOIR || '4242'

async function entrerAvecLeCompteDemo(page, libelle) {
  await page.goto('/')
  await page.getByRole('button', { name: libelle, exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeVisible()
}

test('un élève réserve un plat compatible avec ses allergies, puis l’annule et récupère son argent', async ({ page }) => {
  await entrerAvecLeCompteDemo(page, 'Élève')

  // Premier jour ouvert où l'élève n'a pas encore de repas
  const jours = page.getByRole('tablist', { name: 'Jour du repas' }).getByRole('tab')
  await expect(jours.first()).toBeVisible()
  let jourLibre = false
  for (let position = 0; position < (await jours.count()); position += 1) {
    await jours.nth(position).click()
    if (await page.getByText('Ton repas est réservé').isHidden()) {
      jourLibre = true
      break
    }
  }
  expect(jourLibre, 'au moins un jour ouvert sans réservation').toBe(true)

  // Un plat marqué « Pour toi » : aucun de ses allergènes ne touche le profil
  await page.locator('.carte-plat').filter({ hasText: 'Pour toi' }).first().click()
  await expect(page.locator('.fiche-infos').getByRole('button', { name: 'Vérifié' })).toBeVisible()
  await page.getByRole('button', { name: /Je réserve/ }).click()

  // Ticket : un code de retrait à 4 chiffres
  await expect(page.getByText(/C’est réservé/).first()).toBeVisible()
  const ticket = page.locator('[aria-label^="Ticket de retrait"]').first()
  const code = (await ticket.getAttribute('aria-label')).match(/\d{4}/)[0]

  // Annulation depuis Mes repas : le repas est rendu sur le solde
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Mes repas' }).click()
  const bloc = page.locator('.ticket-bloc').filter({ has: page.locator(`[aria-label$="${code}"]`) })
  await bloc.getByRole('button', { name: /Annuler · récupérer/ }).click()
  await page.getByRole('button', { name: 'Oui, annuler' }).click()
  await expect(page.getByText(/Repas annulé : .* remis sur ton solde/)).toBeVisible()
})

test('le comptoir tape le code d’un ticket du jour et remet le repas', async ({ page }) => {
  await entrerAvecLeCompteDemo(page, 'Comptoir')

  // Sans caméra, le comptoir ouvre directement sur le clavier ; sinon on y passe
  const versClavier = page.getByRole('button', { name: /Taper les 4 chiffres/ })
  if (await versClavier.isVisible()) await versClavier.click()
  await expect(page.locator('.touche').first()).toBeVisible()
  for (const chiffre of CODE_COMPTOIR) {
    await page.locator('.touche').filter({ hasText: new RegExp(`^${chiffre}$`) }).click()
  }

  // La carte du convive s'ouvre : plat, allergies, puis remise
  const remettre = page.getByRole('button', { name: /remettre/i })
  await expect(remettre).toBeVisible()
  await remettre.click()
  await expect(page.getByRole('heading', { name: /Bon appétit/ })).toBeVisible()

  // Le même code ne sert pas deux fois
  await page.getByRole('button', { name: /Code suivant|Suivant/ }).click()
  await expect(page.locator('.touche').first()).toBeVisible()
  for (const chiffre of CODE_COMPTOIR) {
    await page.locator('.touche').filter({ hasText: new RegExp(`^${chiffre}$`) }).click()
  }
  await expect(page.getByText('Pas de repas à remettre')).toBeVisible()
})

test('un parent recharge le solde de son enfant par Mobile Money (simulé)', async ({ page }) => {
  await entrerAvecLeCompteDemo(page, 'Parent')

  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('button', { name: 'Recharger' }).click()
  await page.getByRole('group', { name: 'Montants rapides' }).getByRole('button').first().click()
  await page.getByText('Wave', { exact: true }).click()
  await page.getByLabel('Numéro Wave').fill('0708091011')
  await page.getByRole('button', { name: /^Payer · / }).click()

  await expect(page.getByText('Recharge réussie')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('heading', { name: /peut manger tranquille/ })).toBeVisible()
})
