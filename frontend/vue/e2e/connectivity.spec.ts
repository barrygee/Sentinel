import { test, expect } from '@playwright/test'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState, seedOnlineMode } from './support/seedStore'

/**
 * Connectivity tests: the "Connectivity Mode" setting is visible in settings,
 * and a section with no online source ignores it. The no-data card itself is
 * covered by the Space spec.
 */

test.describe('Connectivity', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
  })

  test('"App Wide Connectivity Mode" setting is visible in App Settings section', async ({
    page,
  }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    await page.getByRole('button', { name: /^settings$/i }).click()
    await expect(page.locator('[role="dialog"]')).toBeVisible()

    // The App Settings section should show the "App Wide Connectivity Mode" setting
    // It should be visible by default (App Settings is the default section)
    await expect(page.locator('#settings-body')).toContainText(/app wide connectivity mode/i)
  })

  test('online mode with no URL still shows the Sea map: Sea has no online source', async ({
    page,
  }) => {
    await seedOnlineMode(page)
    await page.goto('/sea/')
    await waitForShellHydration(page)

    // The card hides the map chrome while it is up, so the rail's zoom button
    // showing is the map itself showing.
    await expect(page.getByRole('button', { name: /zoom in/i }).first()).toBeVisible()
    await expect(page.locator('.no-url-overlay')).toHaveCount(0)
  })
})
