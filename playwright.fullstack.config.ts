import { defineConfig, devices } from '@playwright/test'

/**
 * The full-stack specs (`e2e-fullstack/`), run against an installed Sentinel
 * Suite: no server is started here. CI's native-smoke jobs install one first
 * (`scripts/ci/native-smoke.sh`).
 *
 * They write to the install's database, so use a throwaway one.
 *
 * - `SENTINEL_E2E_BASE_URL` is its web page (default `http://localhost:8160`).
 * - `SENTINEL_E2E_SECTIONS` says which sections it runs (see `sectionDeployment.ts`
 *   in the platform's `tests/e2e/support/`).
 * - `PLAYWRIGHT_CHANNEL=chrome` uses the installed Google Chrome.
 */

const channel = process.env.PLAYWRIGHT_CHANNEL

export default defineConfig({
  testDir: './e2e-fullstack',
  // One at a time: the specs share the install's one database.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // No retries: a smoke test that only passes sometimes should fail.
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 30_000,
  use: {
    baseURL: process.env.SENTINEL_E2E_BASE_URL ?? 'http://localhost:8160',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium-fullstack',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
  ],
})
