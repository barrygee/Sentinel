import { test, expect } from '@playwright/test'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState } from './support/seedStore'

/**
 * Sea domain: the live-vessels map, its right-edge controls rail, the FILTER
 * pane that lists the same vessels the map plots, and the feed notice.
 *
 * The map canvas itself is opaque to Playwright (and to assistive tech), so
 * these tests assert the accessible surfaces: the map region's name, the
 * hidden vessel-count status line, the rail buttons and the pane list.
 */

test.describe('Sea domain', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
  })

  test('map region and vessel-count status line are present', async ({ page }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    await expect(page.getByRole('region', { name: /sea domain map/i })).toBeAttached()
    // The hidden status line states how many vessels the map plots — the
    // fixture has two — and points at the Filter panel for their details.
    await expect(page.getByRole('status', { name: /live vessels/i })).toContainText(
      /2 vessels plotted/i,
      { timeout: 10_000 },
    )
  })

  test('right-edge rail exposes zoom and map-layer controls, not the FILTER categories', async ({
    page,
  }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    const rail = page.getByRole('navigation', { name: /sea map controls/i })
    await expect(rail).toBeVisible()
    await expect(rail.getByRole('button', { name: /zoom in/i })).toBeVisible()
    await expect(rail.getByRole('button', { name: /zoom out/i })).toBeVisible()

    // The vessel FILTER categories live on the left sidebar's FILTER tab only;
    // the rail does not repeat them.
    await expect(rail.getByRole('button', { name: /filter vessels/i })).toHaveCount(0)
    await expect(rail.getByRole('button', { name: /show all vessels/i })).toHaveCount(0)

    const layersTrigger = rail.getByRole('button', { name: /map layers/i })
    await layersTrigger.click()
    // Only the range ring is worth flipping mid-task; vessel labels, ferry
    // routes and ports are set in Settings > SEA > Map Layers.
    await expect(rail.getByRole('button', { name: /range ring/i })).toBeVisible()
    for (const name of [
      /vessel labels/i,
      /ferry routes/i,
      /ports/i,
      /live vessels/i,
      /location names/i,
    ]) {
      await expect(rail.getByRole('button', { name })).toHaveCount(0)
    }
  })

  test('FILTER pane lists the plotted vessels and opens a vessel accordion', async ({ page }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    await page.locator('#map-sidebar-rail [data-tab="search"]').click()
    const pane = page.locator('#msb-pane-search')
    await expect(pane).toBeVisible()

    // Option rows are aria-owned by the listbox rather than nested in it, so
    // they are queried from the pane.
    const list = pane
    await expect(list.getByRole('option', { name: /pride of kent/i })).toBeVisible({
      timeout: 10_000,
    })
    await expect(list.getByRole('option', { name: /ocean harvester/i })).toBeVisible()

    await list.getByRole('option', { name: /pride of kent/i }).click()
    // The accordion shows the vessel's identity and voyage fields.
    // The MMSI appears in the row's secondary line too, so pin to the grid cell.
    await expect(pane.getByText('DOVER')).toBeVisible()
    await expect(pane.getByText('UNDER WAY')).toBeVisible()
    // The row is a data view only — there is no centre-on-map action.
    await expect(pane.getByRole('button', { name: /centre on map/i })).toHaveCount(0)
  })

  test('FILTER rail sub-tab narrows the list to one vessel family', async ({ page }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    await page.locator('#map-sidebar-rail [data-tab="search"]').click()
    const list = page.locator('#msb-pane-search')
    await expect(list.getByRole('option', { name: /pride of kent/i })).toBeVisible({
      timeout: 10_000,
    })

    await page.locator('#map-sidebar-rail [data-filter-cat="fishing"]').click()
    await expect(list.getByRole('option', { name: /ocean harvester/i })).toBeVisible()
    await expect(list.getByRole('option', { name: /pride of kent/i })).toHaveCount(0)
  })

  test('search box filters vessels by name, MMSI, type or destination', async ({ page }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    await page.locator('#map-sidebar-rail [data-tab="search"]').click()
    const pane = page.locator('#msb-pane-search')
    // Option rows are aria-owned by the listbox rather than nested in it, so
    // they are queried from the pane.
    const list = pane
    await expect(list.getByRole('option', { name: /pride of kent/i })).toBeVisible({
      timeout: 10_000,
    })

    await pane.getByRole('combobox', { name: /filter vessels/i }).fill('dover')
    await expect(list.getByRole('option', { name: /pride of kent/i })).toBeVisible()
    await expect(list.getByRole('option', { name: /ocean harvester/i })).toHaveCount(0)
  })

  test('a coverage area over the Open Waters tier takes over the section with a settings shortcut', async ({
    page,
  }) => {
    const overLimit = {
      vessels: [],
      source: 'Open Waters',
      mode: 'online',
      status: 'over-limit',
      error: 'bbox not allowed for this key',
      lastMessageAt: null,
      silentForMs: null,
      reconnectAttempt: 0,
      nextAttemptAt: null,
      newestPositionAt: null,
      vesselCount: 0,
      anonymous: true,
      role: 'anonymous',
      limits: { area: 100, mmsis: 10 },
    }
    await page.route('**/api/sea/vessels**', (route) => {
      void route.fulfill({ contentType: 'application/json', body: JSON.stringify(overLimit) })
    })

    await page.goto('/sea/')
    await waitForShellHydration(page)

    // No vessel can arrive while Open Waters refuses the area, so it takes the
    // full-screen card the URL gate uses rather than a banner over an empty map.
    const overlay = page.locator('.no-url-overlay')
    await expect(overlay).toBeVisible({ timeout: 10_000 })
    await expect(overlay).toContainText(/coverage area too large for your open waters tier/i)
    await expect(overlay).not.toContainText(/bbox not allowed/i)
    // Both side menus are hidden behind the card.
    await expect(page.locator('#map-sidebar-rail')).toBeHidden()
    await expect(page.locator('#sea-side-menu')).toBeHidden()
    await overlay.locator('.no-url-overlay-btn').click()
    await expect(page.locator('[role="dialog"]')).toBeVisible()
  })

  test('off grid with no AIS receiver shows the same card, side menus hidden', async ({ page }) => {
    const noReceiver = {
      vessels: [],
      source: 'SDR off-grid AIS decode',
      mode: 'offgrid',
      status: 'no-source',
      error: null,
      lastMessageAt: null,
      silentForMs: null,
      reconnectAttempt: 0,
      nextAttemptAt: null,
      newestPositionAt: null,
      vesselCount: 0,
    }
    await page.route('**/api/sea/vessels**', (route) => {
      void route.fulfill({ contentType: 'application/json', body: JSON.stringify(noReceiver) })
    })

    await page.goto('/sea/')
    await waitForShellHydration(page)

    const overlay = page.locator('.no-url-overlay')
    await expect(overlay).toBeVisible({ timeout: 10_000 })
    await expect(overlay).toContainText(/no off grid sdr configured/i)
    await expect(page.locator('#map-sidebar-rail')).toBeHidden()
    await expect(page.locator('#sea-side-menu')).toBeHidden()
  })

  test('a live feed shows no notice', async ({ page }) => {
    await page.goto('/sea/')
    await waitForShellHydration(page)

    await expect(page.getByRole('status', { name: /live vessels/i })).toContainText(
      /2 vessels plotted/i,
      { timeout: 10_000 },
    )
    await expect(page.locator('.sea-source-notice')).toHaveCount(0)
    await expect(page.locator('.no-url-overlay')).toHaveCount(0)
  })
})
