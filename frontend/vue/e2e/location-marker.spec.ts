import { test, expect } from '@playwright/test'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks, OFFLINE_MAP_STATUS } from './support/mockApi'

/**
 * The operator's own ⊙ on every map that shows it, after a page load with a
 * saved position. The map is only mounted once the offline-map status has
 * answered (`MapTilesGate`), which can be long after the position is known, so
 * the answer is held back here until the section is showing its cover.
 */

const MAPS = [
  { domain: 'air', marker: '.user-location-marker' },
  { domain: 'sea', marker: '.user-location-marker' },
  { domain: 'comms', marker: '.user-location-marker' },
  { domain: 'space', marker: '.space-user-location-marker' },
]

for (const { domain, marker } of MAPS) {
  test(`${domain} map shows the saved position when the map mounts late`, async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'sentinel_user_location',
        JSON.stringify({ latitude: 51.5, longitude: -0.1, ts: Date.now(), manual: true }),
      )
    })
    await installDefaultMocks(page)
    let answerStatus = (): void => {}
    const statusHeld = new Promise<void>((resolve) => (answerStatus = resolve))
    await page.route('/api/offline-map/status', async (route) => {
      await statusHeld
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(OFFLINE_MAP_STATUS),
      })
    })

    await page.goto(`/${domain}/`)
    await waitForShellHydration(page)
    // The section is mounted, its map is not.
    await expect(page.locator(`#map-wrap[data-domain="${domain}"]`)).toBeAttached()
    await expect(page.locator('.maplibregl-map')).toHaveCount(0)

    answerStatus()

    await expect(page.locator('.maplibregl-map').first()).toBeAttached()
    await expect(page.locator(marker)).toHaveCount(1)
    await expect(page.locator(marker)).toBeVisible()
  })
}
