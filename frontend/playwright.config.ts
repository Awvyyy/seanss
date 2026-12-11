import { defineConfig, devices } from '@playwright/test'

// end-to-end tests run against a live site, by default the docker one:
//   docker compose up --build -d   then   npm run e2e
// E2E_CHANNEL=msedge (or chrome) borrows the browser already on the machine,
// without it playwright wants its own: npx playwright install chromium
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    locale: 'en-GB',
    timezoneId: 'Europe/Tallinn',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.E2E_CHANNEL || undefined } },
  ],
})
