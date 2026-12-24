import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState } from './support/seedStore'
import commsRepeatersFixture from './fixtures/comms-repeaters.json' with { type: 'json' }

/**
 * Comms domain: the UK amateur-radio repeater directory.
 *
 * `repeaters` is the Comms map's default layer, so a plain visit to `/comms/`
 * plots the three fixture sites and lists the same three in the FILTER pane.
 * The map canvas is opaque to Playwright (and to assistive tech), so the map
 * side is asserted through the control's hidden data-table region, and the
 * rest through the sidebar pane the operator actually drives.
 *
 * Fixture (`fixtures/comms-repeaters.json`):
 *   GB3NR  Norwich   2M + 70CM, FM + DMR, OPERATIONAL
 *   GB3CA  Carlisle  2M,         FM,       NOT OPERATIONAL
 *   GB7DN  Durham    70CM,       DMR,      OPERATIONAL
 * Each site is a distinct band/mode/status combination, so a chip that fails
 * to narrow the list is always visible as a wrong row count.
 */

const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** The left sidebar's FILTER tab — the pane `CommsFilter` teleports into. */
const FILTER_TAB = '[data-tab="search"]'

/** Open `/comms/` with the sidebar FILTER pane showing the repeater list. */
async function openCommsFilterPane(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/comms/')
  await waitForShellHydration(page)
  await page.locator(FILTER_TAB).click()
  // The list only populates once the directory fetch has resolved and the
  // control has reported the map's viewport bounds to the store.
  await expect(repeaterOption(page, 'GB3NR')).toBeVisible({ timeout: 10_000 })
}

/** The pane row for one repeater, matched on the accessible name the list sets. */
function repeaterOption(
  page: import('@playwright/test').Page,
  callsign: string,
): ReturnType<import('@playwright/test').Page['getByRole']> {
  return page.getByRole('option', { name: new RegExp(`^Repeater ${callsign},`, 'i') })
}

/** Reveal the collapsed BAND/MODE/STATUS accordion above the list. */
async function expandRepeaterFilters(page: import('@playwright/test').Page): Promise<void> {
  const heading = page.getByRole('button', { name: /^repeater filters$/i })
  await expect(heading).toHaveAttribute('aria-expanded', 'false')
  await heading.click()
  await expect(heading).toHaveAttribute('aria-expanded', 'true')
}

/** One chip inside the named chip row (BAND, MODE or STATUS). */
function chip(
  page: import('@playwright/test').Page,
  rowLabel: string,
  chipLabel: string,
): ReturnType<import('@playwright/test').Page['getByRole']> {
  return page
    .getByRole('group', { name: new RegExp(`^${rowLabel}$`, 'i') })
    .getByRole('button', { name: new RegExp(`^${chipLabel}$`, 'i') })
}

test.describe('Comms domain repeaters', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
  })

  test('map region and the repeaters data-table equivalent are present', async ({ page }) => {
    await page.goto('/comms/')
    await waitForShellHydration(page)

    await expect(page.getByRole('region', { name: /comms domain map/i })).toBeAttached()

    // The WebGL canvas is opaque to assistive tech, so the control mirrors the
    // plotted sites into a hidden table — one row per licensed channel, which
    // is four across the three fixture sites (GB3NR is dual-band).
    const repeaterRegion = page.getByRole('region', { name: /amateur radio repeaters/i })
    await expect(repeaterRegion).toBeAttached({ timeout: 10_000 })
    await expect(repeaterRegion).toContainText('GB3NR')
    await expect(repeaterRegion).toContainText('GB3CA')
    await expect(repeaterRegion).toContainText('GB7DN')
  })

  test('FILTER pane lists every in-view repeater with its town, bands and modes', async ({
    page,
  }) => {
    await openCommsFilterPane(page)

    await expect(repeaterOption(page, 'GB3NR')).toBeVisible()
    await expect(repeaterOption(page, 'GB3CA')).toBeVisible()
    await expect(repeaterOption(page, 'GB7DN')).toBeVisible()

    // The secondary line carries the detail an operator scans for, and a site
    // with no working channel is called out rather than silently listed.
    await expect(repeaterOption(page, 'GB3NR')).toContainText('NORWICH')
    await expect(repeaterOption(page, 'GB3NR')).toContainText('2M')
    await expect(repeaterOption(page, 'GB3NR')).toContainText('70CM')
    await expect(repeaterOption(page, 'GB3CA')).toContainText('OFF AIR')
    await expect(repeaterOption(page, 'GB7DN')).not.toContainText('OFF AIR')
  })

  test('the search box narrows the repeater list by town', async ({ page }) => {
    await openCommsFilterPane(page)

    // With repeaters the only Comms layer on, the search box names that set.
    await page.getByRole('combobox', { name: /filter repeaters/i }).fill('durham')

    await expect(repeaterOption(page, 'GB7DN')).toBeVisible()
    await expect(repeaterOption(page, 'GB3NR')).toHaveCount(0)
    await expect(repeaterOption(page, 'GB3CA')).toHaveCount(0)
  })

  test('the BAND chips narrow the list, and ALL clears the narrowing again', async ({ page }) => {
    await openCommsFilterPane(page)
    await expandRepeaterFilters(page)

    const twoMetres = chip(page, 'Band', '2M')
    await expect(twoMetres).toHaveAttribute('aria-pressed', 'false')
    await twoMetres.click()
    await expect(twoMetres).toHaveAttribute('aria-pressed', 'true')

    // GB7DN is 70CM-only, so it leaves the list; the two 2M sites stay.
    await expect(repeaterOption(page, 'GB3NR')).toBeVisible()
    await expect(repeaterOption(page, 'GB3CA')).toBeVisible()
    await expect(repeaterOption(page, 'GB7DN')).toHaveCount(0)

    await chip(page, 'Band', 'All').click()
    await expect(twoMetres).toHaveAttribute('aria-pressed', 'false')
    await expect(repeaterOption(page, 'GB7DN')).toBeVisible()
  })

  test('the MODE chips list only the modes the directory carries and narrow the list', async ({
    page,
  }) => {
    await openCommsFilterPane(page)
    await expandRepeaterFilters(page)

    const modeRow = page.getByRole('group', { name: /^mode$/i })
    // The fixture carries FM and DMR only — no chip is offered for a mode no
    // repeater in the directory actually supports.
    await expect(modeRow.getByRole('button', { name: /^fm$/i })).toBeVisible()
    await expect(modeRow.getByRole('button', { name: /^dmr$/i })).toBeVisible()
    await expect(modeRow.getByRole('button', { name: /^fusion$/i })).toHaveCount(0)
    await expect(modeRow.getByRole('button', { name: /^d-star$/i })).toHaveCount(0)

    await modeRow.getByRole('button', { name: /^dmr$/i }).click()

    // GB3CA is FM-only; GB3NR carries DMR on its 70CM channel.
    await expect(repeaterOption(page, 'GB7DN')).toBeVisible()
    await expect(repeaterOption(page, 'GB3NR')).toBeVisible()
    await expect(repeaterOption(page, 'GB3CA')).toHaveCount(0)
  })

  test('the STATUS chips are single-select and split on-air from off-air sites', async ({
    page,
  }) => {
    await openCommsFilterPane(page)
    await expandRepeaterFilters(page)

    const allSites = chip(page, 'Status', 'All')
    const onAir = chip(page, 'Status', 'On air')
    const offAir = chip(page, 'Status', 'Off air')
    await expect(allSites).toHaveAttribute('aria-pressed', 'true')

    await offAir.click()
    await expect(offAir).toHaveAttribute('aria-pressed', 'true')
    // Single-select: choosing one status releases the others.
    await expect(allSites).toHaveAttribute('aria-pressed', 'false')
    await expect(onAir).toHaveAttribute('aria-pressed', 'false')
    await expect(repeaterOption(page, 'GB3CA')).toBeVisible()
    await expect(repeaterOption(page, 'GB3NR')).toHaveCount(0)
    await expect(repeaterOption(page, 'GB7DN')).toHaveCount(0)

    await onAir.click()
    await expect(repeaterOption(page, 'GB3CA')).toHaveCount(0)
    await expect(repeaterOption(page, 'GB3NR')).toBeVisible()
    await expect(repeaterOption(page, 'GB7DN')).toBeVisible()
  })

  test('expanding a repeater row reveals its channel detail', async ({ page }) => {
    await openCommsFilterPane(page)

    // `aria-selected` tracks keyboard focus, not disclosure — the accordion
    // body is what appears, and only for the row that was clicked.
    const expandedRow = page.locator('.bfp-accordion-body')
    await expect(expandedRow).toHaveCount(0)

    await repeaterOption(page, 'GB3NR').click()
    await expect(expandedRow).toHaveCount(1)
    await expect(expandedRow).toBeVisible()

    // The SITE grid, then a section per licensed channel — GB3NR is dual-band,
    // so both its channels' frequencies are listed.
    const norwichStation = commsRepeatersFixture.stations[0]!
    await expect(expandedRow).toContainText(norwichStation.locator)
    await expect(expandedRow).toContainText(norwichStation.keeper)
    for (const channel of norwichStation.channels) {
      // The section is titled by band and UK channel designator; the tune cells
      // carry the bare frequency, with the unit in their "OUTPUT · NFM" label.
      await expect(expandedRow).toContainText(`${channel.band} · ${channel.channel}`)
      await expect(expandedRow).toContainText(channel.txMhz.toFixed(4))
      await expect(expandedRow).toContainText(channel.rxMhz.toFixed(4))
    }

    // Clicking the open row again closes it.
    await repeaterOption(page, 'GB3NR').click()
    await expect(expandedRow).toHaveCount(0)
  })

  test('the REPEATER FILTERS bar takes the shared section-bar look from BaseAccordionSection', async ({
    page,
  }) => {
    // Unit tests run without the component's scoped CSS, so only a browser shows
    // whether the shared look actually reaches Comms.
    await openCommsFilterPane(page)
    const heading = page.getByRole('button', { name: /^repeater filters$/i })
    const title = heading.locator('.base-accordion-title')
    const chevron = heading.locator('.base-accordion-chevron')

    await expect(heading).toHaveCSS('height', '44px')
    await expect(heading).toHaveCSS('padding-left', '24px')
    await expect(title).toHaveCSS('font-size', '9px')
    await expect(title).toHaveCSS('font-weight', '700')
    await expect(title).toHaveCSS('text-transform', 'uppercase')
    // offsetLeft (from the position:relative bar) is layout only, so the
    // sidebar's slide-in transform can't skew it the way bounding boxes are.
    expect(await title.evaluate((element) => (element as HTMLElement).offsetLeft)).toBe(24)

    // Closed: the chevron points right (rotated -90deg) in the dim ink.
    await page.mouse.move(0, 0)
    await expect(chevron).toHaveCSS('transform', 'matrix(0, -1, 1, 0, 0, 0)')
    const closedColour = await chevron.evaluate((element) => getComputedStyle(element).color)

    await expandRepeaterFilters(page)
    await page.mouse.move(0, 0)
    // Open: it points down and takes the accent colour.
    await expect(chevron).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)')
    await expect(chevron).not.toHaveCSS('color', closedColour)
  })

  test('the repeater pane and its chips have no WCAG 2.2 AA violations', async ({ page }) => {
    await openCommsFilterPane(page)
    await expandRepeaterFilters(page)
    await repeaterOption(page, 'GB3NR').click()

    // Scoped to the sidebar pane, not the whole page: `a11y.spec.ts` already
    // audits the /comms/ shell, and a second full-page axe run here competes
    // with that suite's scans badly enough to time one of them out under the
    // default four workers. This scan is about the surfaces the repeater
    // feature added — the chip rows, the list and the expanded detail.
    const results = await new AxeBuilder({ page })
      .withTags(WCAG_AA_TAGS)
      .include('#msb-pane-search')
      .analyze()

    expect(
      results.violations,
      `axe violations on the Comms repeater pane: ${results.violations
        .map((violation) => violation.id)
        .join(', ')}`,
    ).toEqual([])
  })

  test('an empty directory leaves the list empty rather than erroring', async ({ page }) => {
    // Registered after installDefaultMocks so this override wins.
    await page.route('**/api/comms/repeaters', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ source: 'bundled', fetchedAt: null, stations: [] }),
      })
    })

    await page.goto('/comms/')
    await waitForShellHydration(page)
    await page.locator(FILTER_TAB).click()

    await expect(page.getByRole('region', { name: /amateur radio repeaters/i })).toContainText(
      /no amateur radio repeaters in view/i,
      { timeout: 10_000 },
    )
    await expect(page.getByRole('option', { name: /^Repeater /i })).toHaveCount(0)
    // With no directory the repeater filters take no part in the pane at all.
    await expect(page.getByRole('button', { name: /^repeater filters$/i })).toHaveCount(0)
  })
})

test.describe('Comms with no APRS source', () => {
  /**
   * APRS needs a radio (or a KISS TNC); REPEATERS needs neither a
   * radio nor the internet. So choosing APRS shows the no-data card, but the
   * rails stay up for the operator to switch back to REPEATERS, which shows.
   */
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await page.route('/api/settings/comms', (route) => {
      void route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ defaultLayers: ['repeaters'] }),
      })
    })
  })

  test('APRS shows the card with the rails up; REPEATERS shows the map', async ({ page }) => {
    await page.goto('/comms/')
    await waitForShellHydration(page)

    const overlay = page.locator('.no-url-overlay')
    // REPEATERS, the default layer, is not covered.
    await expect(page.getByRole('region', { name: /amateur radio repeaters/i })).toBeAttached({
      timeout: 10_000,
    })
    await expect(overlay).toHaveCount(0)

    // The layer buttons sit under the FILTER tab.
    await page.locator(FILTER_TAB).click()
    await page.locator('#map-sidebar-rail [data-filter-cat="aprs"]').click()
    await expect(overlay).toBeVisible()
    await expect(overlay).toContainText(/no sdr configured/i)
    await expect(page.locator('#map-sidebar-rail')).toBeVisible()
    await expect(page.locator('#comms-side-menu')).toBeVisible()

    await page.locator('#map-sidebar-rail [data-filter-cat="repeaters"]').click()
    await expect(overlay).toHaveCount(0)
  })
})

test.describe('Comms GRID menu', () => {
  test('the grid names have their font before the menu is first opened', async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await page.goto('/comms/')
    await waitForShellHydration(page)
    await expect(page.locator('#comms-grid-panel')).toBeHidden()
    // Fetched only on opening, the names showed in a wider font, then shrank.
    await expect
      .poll(() => page.evaluate(() => document.fonts.check("500 12px 'Barlow Condensed'")))
      .toBe(true)
    await expect(page.locator('#comms-grid-panel')).toBeHidden()
  })
})
