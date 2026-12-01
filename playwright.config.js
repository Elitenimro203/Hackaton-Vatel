// Tests de parcours dans un vrai navigateur (téléphone 360 px) : réserver, servir au comptoir, recharger.
import { defineConfig, devices } from '@playwright/test'

// PARCOURS_URL : l'appli à tester (par défaut, le build servi par « vite preview » sur la machine)
const adresse = process.env.PARCOURS_URL || 'http://localhost:4173'

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: adresse,
    ...devices['Pixel 5'],
    viewport: { width: 360, height: 780 },
    locale: 'fr-FR',
    timezoneId: 'Africa/Abidjan',
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  webServer: process.env.PARCOURS_URL
    ? undefined
    : { command: 'npm run preview -- --port 4173 --strictPort', url: adresse, reuseExistingServer: true, timeout: 60_000 },
})
