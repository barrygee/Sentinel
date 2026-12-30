import { test, expect, type Page } from '../sentinel/tests/e2e/support/test'
import { isDeployed } from '../sentinel/tests/e2e/support/sectionDeployment'

/**
 * What the browser gets of the SDR Managers and the map in each native-smoke leg:
 *   1. There is no Settings › SDR Manager: Settings › SDR lists the Sentinel hosts
 *      exactly when sdr-manager-remote runs, and App Settings › ACCESS has the SDR
 *      Manager password exactly when sdr-manager-local runs.
 *   2. Settings still downloads MapLibre and draws a map.
 *   3. A map section of a fresh install shows the "no map tiles" card.
 *
 * SDR Manager-only mode has no section, so the platform's own CI covers it.
 */

/** Requests only a map makes: the MapLibre library, the map component, tiles and sprites. */
const MAP_REQUEST =
  /loadShare__maplibre_mf_2_gl|\/MapLibreMap-[^/]+\.js$|\/api\/offline-map\/basemap\/|\/assets\/sprites?\//

function recordMapRequests(page: Page): string[] {
  const mapRequests: string[] = []
  page.on('request', (request) => {
    if (MAP_REQUEST.test(request.url())) mapRequests.push(request.url())
  })
  return mapRequests
}

/** The headings of the Settings page's group cards, in page order. */
async function groupLabels(page: Page): Promise<string[]> {
  const headings = page.locator('#settings-panel .settings-group-card-heading')
  return (await headings.allTextContents()).map((label) => label.trim())
}

/**
 * Opens every Settings group card. Each card with a heading starts folded, so
 * the settings inside are hidden until its heading is clicked.
 */
async function expandGroups(page: Page): Promise<void> {
  await expect(page.locator('#settings-panel .settings-group-card-heading').first()).toBeVisible()
  const folded = page.locator('#settings-panel .settings-group-card-toggle[aria-expanded="false"]')
  while ((await folded.count()) > 0) await folded.first().click()
}

test.describe('the full app', () => {
  test('Settings › SDR lists Sentinel hosts and this machine only when their services run', async ({
    page,
  }) => {
    test.skip(!isDeployed('radio'), 'no radio hub, so no Settings › SDR')
    await page.goto('/settings/sdr')
    await expandGroups(page)

    const panel = page.locator('#settings-panel')
    // Radios added by IP and port need no SDR Manager service at all.
    await expect(panel.getByRole('heading', { name: 'Non-Sentinel SDR Devices' })).toBeVisible()
    await expect(panel.getByRole('heading', { name: 'Sentinel Hosts' })).toHaveCount(
      isDeployed('sdr-manager-remote') ? 1 : 0,
    )
    await expect.poll(() => groupLabels(page)).toContain('DEVICES')
    // This machine's password and settings file are in App Settings, not here.
    expect(await groupLabels(page)).not.toContain('ACCESS')
    // The full app has no SDR Manager page of its own.
    await expect(
      page.getByRole('button', { name: /^SDR Manager( ?\(needs attention\))?$/ }),
    ).toHaveCount(0)
    await page.goto('/settings/app')
    // ACCESS (Secure Connection) and CONFIGURATION (Export All) are core's, so always there.
    await expect.poll(() => groupLabels(page)).toContain('ACCESS')
    expect(await groupLabels(page)).toContain('CONFIGURATION')
    await expandGroups(page)
    await expect(
      panel.getByRole('button', { name: 'SDR Manager Password', exact: true }),
    ).toHaveCount(isDeployed('sdr-manager-local') ? 1 : 0)
    // The hotspot is SDR Manager-only mode's.
    await expect(panel.getByRole('button', { name: 'Hotspot', exact: true })).toHaveCount(0)
  })

  test('still downloads MapLibre and draws a map', async ({ page }) => {
    const mapRequests = recordMapRequests(page)
    // Settings › App Settings' Offline Maps area map, built while Settings
    // is open. It is the one map every leg has: the SDR section (the only
    // one some legs deploy) has no map, and a fresh install has no tiles,
    // so the section maps show their card instead.
    await page.goto('/settings/app')

    const canvas = page.locator('canvas.maplibregl-canvas').first()
    await expect(canvas).toBeAttached({ timeout: 30_000 })
    expect(mapRequests.some((url) => /loadShare__maplibre_mf_2_gl/.test(url))).toBe(true)
    expect(mapRequests.some((url) => /\/MapLibreMap-[^/]+\.js$/.test(url))).toBe(true)
  })

  test('shows only the no-map-tiles card on a map section of a fresh install', async ({ page }) => {
    // No install ships map tiles, so a map section opens on the card, with
    // nothing of the section mounted behind it.
    const mapSection = ['air', 'sea', 'comms'].find((sectionId) => isDeployed(sectionId))
    test.skip(!mapSection, 'no map section in this leg')
    await page.goto(`/${mapSection}/`)

    await expect(page.getByText('No map tiles downloaded.')).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(0)
  })
})
