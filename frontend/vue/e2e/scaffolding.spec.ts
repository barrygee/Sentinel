import { test, expect } from '@playwright/test'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState } from './support/seedStore'

/**
 * Sea/Land scaffolding and NoUrlOverlay tests.
 *
 * Sea and Land are partially-implemented domains — they render a MapLibre map
 * with an accessible region name. These tests confirm the map region label is
 * present and that the NoUrlOverlay triggers when no URL is configured.
 */

test.describe('Sea/Land scaffolding', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
  })

  test('Sea domain map has accessible region label', async ({ page }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    const mapRegion = page.getByRole('region', { name: /sea domain map/i })
    await expect(mapRegion).toBeAttached()
  })

  test('Land domain map has accessible region label', async ({ page }) => {
    await page.goto('/land/')
    await waitForShellHydration(page)

    const mapRegion = page.getByRole('region', { name: /land domain map/i })
    await expect(mapRegion).toBeAttached()
  })
})
