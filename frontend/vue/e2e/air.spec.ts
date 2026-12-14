import { test, expect, type Page } from '@playwright/test'
import { waitForShellHydration } from './support/hydrationGate'
import { openSettingsGroups } from './support/settingsGroups'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState, seedOnlineMode } from './support/seedStore'
import milClassificationFixture from './fixtures/adsb-mil-classification.json' with { type: 'json' }

/**
 * Air domain tests: map region, AirSideMenu expand/collapse, overlay buttons,
 * filter combobox, AIRCRAFT accordion, no REPLAY tab (flight replay was removed).
 */

test.describe('Air domain', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
  })

  test('Air domain map has accessible region label', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    const mapRegion = page.getByRole('region', { name: /air domain map/i })
    await expect(mapRegion).toBeAttached()
  })

  test('AirSideMenu MAP LAYERS accordion expands on click', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    // The rail no longer expands/collapses; overlays live in a MAP LAYERS
    // accordion that toggles on click (aria-expanded reflects the state).
    const layersButton = page.getByRole('button', { name: /map layers/i })
    await expect(layersButton).toBeVisible()
    await expect(layersButton).toHaveAttribute('aria-expanded', 'false')

    await layersButton.click()
    await expect(layersButton).toHaveAttribute('aria-expanded', 'true')
    // A grouped overlay toggle is now revealed. The panel keeps only the few
    // worth flipping mid-task — the rest moved to Settings > Map Layers.
    await expect(page.getByRole('button', { name: /^range rings$/i })).toBeVisible()

    await layersButton.click()
    await expect(layersButton).toHaveAttribute('aria-expanded', 'false')
  })

  test('the sidebar FILTER sub-tabs expose all / civil / military aircraft modes', async ({
    page,
  }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    // The aircraft-filter modes are the left sidebar's sub-tabs beneath FILTER,
    // shown while the FILTER tab is open.
    await page.locator('[data-tab="search"]').click()

    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="aircraft"]')).toBeVisible()
    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="civil"]')).toBeVisible()
    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="milAircraft"]')).toBeVisible()
    await expect(page.getByRole('button', { name: /^civil aircraft$/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /^military aircraft$/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /^all aircraft$/i })).toBeVisible()
  })

  test('filter combobox is rendered in the SEARCH sidebar pane', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    // Open the SEARCH pane
    // Use data-tab selector to avoid strict-mode ambiguity with the AirSideMenu
    // "Search" button which shares the same accessible name pattern
    await page.locator('[data-tab="search"]').click()
    await expect(page.locator('#msb-pane-search')).toBeVisible()

    // The filter input (combobox) should be present
    const filterInput = page.getByRole('combobox', {
      name: /filter aircraft by callsign/i,
    })
    await expect(filterInput).toBeVisible()
  })

  test('filter combobox shows results when data is stubbed', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    await page.locator('[data-tab="search"]').click()
    await expect(page.locator('#msb-pane-search')).toBeVisible()

    // Categories are single-select rail sub-tabs now. AirFilter reads aircraft from
    // the MapLibre adsbControl (no live control here), but the STATIC airports list
    // (AIRPORTS_DATA) is always available — switch to the airports sub-tab and search
    // "Heathrow" for a reliable, no-stub result row.
    await page.locator('.msb-rail-subbtn[data-filter-cat="airports"]').click()

    const filterInput = page.getByRole('combobox', {
      name: /filter aircraft by callsign/i,
    })
    await filterInput.fill('Heathrow')

    // The matching airport row appears in the airports category list.
    await expect(page.locator('.bfp-result-item').first()).toBeVisible({ timeout: 5000 })
    await expect(page.locator('#filter-results')).toContainText('EGLL')
  })

  test('filter combobox shows "No results" for non-matching query', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    await page.locator('[data-tab="search"]').click()
    await expect(page.locator('#msb-pane-search')).toBeVisible()

    const filterInput = page.getByRole('combobox', {
      name: /filter aircraft by callsign/i,
    })
    await filterInput.fill('XYZZYNOTFOUND')

    await expect(page.locator('.bfp-no-results')).toBeVisible()
    await expect(page.locator('.bfp-no-results')).toContainText(/no results/i)
  })

  test('FILTER rail exposes single-select category sub-tabs', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    await page.locator('[data-tab="search"]').click()
    await expect(page.locator('#msb-pane-search')).toBeVisible()

    // The three air category sub-tabs render in the rail beneath the FILTER tab.
    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="aircraft"]')).toBeVisible()
    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="airports"]')).toBeVisible()
    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="mil"]')).toBeVisible()

    // Selecting one marks it active (single-select), announced via aria-pressed.
    await page.locator('.msb-rail-subbtn[data-filter-cat="airports"]').click()
    await expect(page.locator('.msb-rail-subbtn[data-filter-cat="airports"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('sidebar rail has no REPLAY tab (flight replay was removed)', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    await expect(page.locator('[data-tab="playback"]')).toHaveCount(0)
  })

  test('NoUrlOverlay hides when settings API returns a valid online URL', async ({ page }) => {
    // Provide a valid URL — no overlay should appear
    await page.route('/api/settings/air', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ onlineDataSourceURL: 'http://192.168.1.1:8080/data/aircraft.json' }),
      })
    })

    await page.goto('/air/')
    await waitForShellHydration(page)

    // Overlay must not be visible
    await expect(page.locator('.no-url-overlay')).not.toBeVisible()
  })

  test('NoUrlOverlay shows when settings API returns no online URL', async ({ page }) => {
    await seedOnlineMode(page)
    await page.route('/api/settings/air', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ onlineDataSourceURL: '' }),
      })
    })

    await page.goto('/air/')
    await waitForShellHydration(page)

    await expect(page.locator('.no-url-overlay')).toBeVisible({ timeout: 8000 })
  })

  // The ALWAYS ON column can only be ticked for a field switched on for civil or
  // military traffic; a locked box is dimmed so it doesn't read as tickable.
  // jsdom doesn't apply the component's CSS, so this needs a real browser.
  test('locked ALWAYS ON label boxes are dimmed until their field is switched on', async ({
    page,
  }) => {
    const fieldsOff = {
      callsign: false,
      altitude: false,
      speed: false,
      heading: false,
      aircraftType: false,
      registration: false,
      squawk: false,
      category: false,
    }
    await page.route('/api/settings/air', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          onlineDataSourceURL: 'http://192.168.1.1:8080/data/aircraft.json',
          labelDataPoints: {
            civil: { ...fieldsOff, callsign: true },
            mil: { ...fieldsOff },
            always: { ...fieldsOff },
          },
        }),
      })
    })
    await page.goto('/settings/air')
    await waitForShellHydration(page)
    await openSettingsGroups(page)

    const boxStyle = (name: string) =>
      page.getByRole('checkbox', { name, exact: true }).evaluate((input) => {
        const box = getComputedStyle(input.nextElementSibling as Element)
        return { opacity: box.opacity, cursor: box.cursor }
      })
    const lockedAltitude = page.getByRole('checkbox', { name: 'Altitude — Always On', exact: true })
    await expect(lockedAltitude).toBeDisabled()
    expect(await boxStyle('Altitude — Always On')).toEqual({
      opacity: '0.35',
      cursor: 'not-allowed',
    })
    await expect(
      page.getByRole('checkbox', { name: 'Callsign — Always On', exact: true }),
    ).toBeEnabled()
    expect(await boxStyle('Callsign — Always On')).toEqual({ opacity: '1', cursor: 'pointer' })

    // Switching Altitude on for civil traffic unlocks its ALWAYS ON box.
    // The native input is visually hidden (it stays in the tab order), so toggle
    // it from the keyboard.
    await page.getByRole('checkbox', { name: 'Altitude — Civil', exact: true }).focus()
    await page.keyboard.press('Space')
    await expect(lockedAltitude).toBeEnabled()
    expect(await boxStyle('Altitude — Always On')).toEqual({ opacity: '1', cursor: 'pointer' })
  })

  // Regression test for the IconRail/IconRailAccordion touch-tooltip fix (see the
  // identical Space-domain test in space.spec.ts): IconRailAccordion is a
  // multi-root component, so Vue's scoped-CSS slot scope-id propagation doesn't
  // carry IconRail's `:slotted([data-tooltip])` suppression down into it — it
  // needs (and now has) its own copy of the rule for its own trigger/panel slot
  // content. jsdom can't evaluate media queries or pseudo-elements, so this can
  // only be verified in a real browser; it directly exercises both the rail's
  // own button (Zoom in) and an accordion sub-button (Range ring, inside the
  // MAP LAYERS panel).
  test('touch viewport suppresses the tooltip pseudo-element on rail and accordion buttons', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/air/')
    await waitForShellHydration(page)

    await page.locator('#sm-layers-btn').click()
    const rangeRingButton = page.locator('button[data-tooltip="RANGE RINGS"]')
    await expect(rangeRingButton).toBeVisible()

    const zoomInTooltipDisplay = await page
      // Scoped to the rail: the Settings › Offline Maps preview has its own
      // ZOOM IN button (BaseZoomButtons) in the page too.
      .locator('#side-menu button[data-tooltip="ZOOM IN"]')
      .evaluate((button) => getComputedStyle(button, '::before').display)
    const rangeRingTooltipDisplay = await rangeRingButton.evaluate(
      (button) => getComputedStyle(button, '::before').display,
    )

    expect(zoomInTooltipDisplay).toBe('none')
    expect(rangeRingTooltipDisplay).toBe('none')
  })

  test('a military base map click opens the MIL list on that base, expanded', async ({ page }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)
    // The base markers are drawn on the map canvas, so fire the event a
    // marker click sends (MilitaryBasesControl's unit spec pins that).
    await page.evaluate(() =>
      document.dispatchEvent(
        new CustomEvent('air-open-military-base', { detail: { name: 'RAF Coningsby' } }),
      ),
    )
    const option = page.getByRole('option', { name: 'EGXC, RAF CONINGSBY, expanded' })
    await expect(option).toBeVisible()
    // The accordion renders after the listbox, not inside the option.
    await expect(page.getByText('53.0930°N', { exact: true })).toBeVisible()
    await expect(page.getByText('0.1664°W', { exact: true })).toBeVisible()
    // Only the clicked base is open.
    await expect(page.getByRole('option', { name: /, expanded$/ })).toHaveCount(1)
  })
})

/**
 * Military-vs-civil classification, end to end.
 *
 * The colour an aircraft renders in is the whole point of the distinction —
 * lime for military, blue for civil — and it is decided from the feed's
 * `dbFlags` marker. These tests drive that from a stubbed upstream response
 * through the real AdsbLiveControl to the rendered label, which is the one
 * path the unit tests cannot cover: they assert the classifier's return value,
 * not that the map paints it.
 *
 * Assertions read the arrow SVG's stroke rather than the MapLibre canvas.
 * Aircraft icons are drawn into WebGL and are unreadable from the DOM, but the
 * callsign label beside each one is a real DOM marker carrying the same colour.
 */
/** Every aircraft in the classification fixture renders one callsign label. */
const FIXTURE_AIRCRAFT_COUNT = milClassificationFixture.ac.length
/** Arrows take a colour from the altitude ramp. */
const ALTITUDE_COLOUR = /^hsl\(/

test.describe('Air domain aircraft classification', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    // Registered after the defaults so this override wins (Playwright matches
    // most-recently-registered first) — the default stub serves an empty list.
    // The basemap style is served by the backend (`/assets` proxies to :8080),
    // which the e2e run does not start — so on a clean runner the style 502s,
    // the map never fires `load`, and no map control's `onAdd` ever runs. The
    // classification tests need the map, not the basemap, so a minimal valid
    // style stands in for it; everything else under /assets stays unavailable,
    // exactly as it is on CI.
    await page.route('**/assets/**', (route) => {
      if (!route.request().url().endsWith('.json')) return route.abort()
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          version: 8,
          name: 'e2e-basemap',
          sources: {},
          layers: [
            { id: 'background', type: 'background', paint: { 'background-color': '#0b0e14' } },
          ],
        }),
      })
    })
    await page.route('**/api/air/adsb/point/**', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(milClassificationFixture),
      })
    })
  })

  /** The arrow shape inside the callsign label for one aircraft. */
  const arrowShapeFor = (page: Page, callsign: string) =>
    page.locator('.maplibregl-marker').filter({ hasText: callsign }).locator('.adsb-arrow polygon')

  /**
   * Open the Air map and wait until the feed's aircraft are actually on it.
   *
   * The labels only mount once the map style has loaded *and* the first poll
   * has come back, which on a loaded CI runner runs well past Playwright's 5 s
   * assertion default (the test budget is 60 s). Waiting for the response and
   * the first marker makes that a precondition rather than something every
   * assertion below has to outlast.
   */
  async function gotoAirWithAircraft(page: Page): Promise<void> {
    const firstPoll = page.waitForResponse((response) =>
      response.url().includes('/api/air/adsb/point/'),
    )
    await page.goto('/air/')
    await waitForShellHydration(page)
    await firstPoll
    // Wait for the aircraft themselves, not just any marker: sentry sites and
    // airports mount their own markers on map load, so `.maplibregl-marker`
    // alone goes green before a single aircraft label exists.
    await expect(page.locator('.adsb-arrow')).toHaveCount(FIXTURE_AIRCRAFT_COUNT, {
      timeout: 30_000,
    })
  }

  test('colours military and civil arrows by altitude', async ({ page }) => {
    await gotoAirWithAircraft(page)

    await expect(arrowShapeFor(page, 'RCH456')).toHaveAttribute('stroke', ALTITUDE_COLOUR)
    await expect(arrowShapeFor(page, 'BAW123')).toHaveAttribute('stroke', ALTITUDE_COLOUR)
  })

  test('classifies a military aircraft flying on a civil-block hex', async ({ page }) => {
    await gotoAirWithAircraft(page)

    // PAT090 is a US Army C172 on an N-number: hex 0xAAB198 sits in a civil
    // allocation block, so no ICAO hex range can identify it. Only the feed's
    // dbFlags marker can, which is exactly what the classifier previously
    // ignored. Its arrow takes the altitude colour like any other; the type
    // badge is what shows it was classified military.
    const label = page.locator('.maplibregl-marker').filter({ hasText: 'PAT090' })
    await expect(label.locator('.mil-model-badge')).toBeVisible()
  })

  test('gives a military aircraft its lime type badge and leaves a civil one without', async ({
    page,
  }) => {
    await gotoAirWithAircraft(page)

    const militaryLabel = page.locator('.maplibregl-marker').filter({ hasText: 'RCH456' })
    await expect(militaryLabel.locator('.mil-model-badge')).toHaveText('C17')

    const civilLabel = page.locator('.maplibregl-marker').filter({ hasText: 'BAW123' })
    await expect(civilLabel).toBeVisible()
    await expect(civilLabel.locator('.mil-model-badge')).toHaveCount(0)
  })

  test('the MILITARY filter mode hides civil aircraft and keeps military ones', async ({
    page,
  }) => {
    await gotoAirWithAircraft(page)

    // Both are on the map before any filtering.
    await expect(arrowShapeFor(page, 'BAW123')).toHaveCount(1)

    // The aircraft-filter modes are the sidebar's sub-tabs beneath FILTER.
    await page.locator('[data-tab="search"]').click()
    await page.locator('.msb-rail-subbtn[data-filter-cat="milAircraft"]').click()

    await expect(page.locator('.maplibregl-marker').filter({ hasText: 'BAW123' })).toHaveCount(0)
    await expect(arrowShapeFor(page, 'RCH456')).toHaveCount(1)
    await expect(arrowShapeFor(page, 'PAT090')).toHaveCount(1)
  })
})

test.describe('Air off grid with no ADS-B SDR', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await page.route('/api/settings/air', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ sourceOverride: 'offgrid' }),
      })
    })
    // The backend's answer when no SDR is chosen as the ADS-B source.
    await page.route('**/api/sdr/adsb/claim', (route) => {
      if (route.request().method() !== 'POST') {
        void route.fulfill({ status: 204 })
        return
      }
      void route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          detail: { code: 'no_source', message: 'No SDR Manager device is set.' },
        }),
      })
    })
  })

  test('shows the no-data card with both side menus and the altitude key hidden', async ({
    page,
  }) => {
    await page.goto('/air/')
    await waitForShellHydration(page)

    const overlay = page.locator('.no-url-overlay')
    await expect(overlay).toBeVisible({ timeout: 10_000 })
    await expect(overlay).toContainText(/no off grid sdr configured/i)
    await expect(page.locator('#map-sidebar-rail')).toBeHidden()
    await expect(page.locator('#side-menu')).toBeHidden()
    await expect(page.locator('.altitude-legend')).toBeHidden()
  })
})
