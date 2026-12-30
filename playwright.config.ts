import { defineConfig, devices } from '@playwright/test'

/**
 * This app's browser and accessibility specs (`e2e/`), run against the built web
 * app in `spa-dist/` with a stubbed API: run `npm run build` first.
 *
 * - `A11Y_BASE_URL=http://localhost:8160` uses a running app instead.
 * - `PLAYWRIGHT_CHANNEL=chrome` uses the installed Google Chrome.
 */

// Not Vite's usual 4173, where another Sentinel repo's preview may be running.
const PREVIEW_PORT = 4160
const externalBaseUrl = process.env.A11Y_BASE_URL
const baseURL = externalBaseUrl ?? `http://localhost:${PREVIEW_PORT}`
const channel = process.env.PLAYWRIGHT_CHANNEL

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 60_000,
  use: { baseURL, trace: 'on-first-retry' },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], ...(channel ? { channel } : {}) },
    },
  ],
  ...(externalBaseUrl
    ? {}
    : {
        webServer: {
          command: `npm run preview --prefix sentinel/frontend/vue -- --port ${PREVIEW_PORT} --strictPort`,
          url: baseURL,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
        },
      }),
})
