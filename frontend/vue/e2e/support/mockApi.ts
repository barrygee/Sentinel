import type { Page } from '@playwright/test'
import seaVesselsFixture from '../fixtures/sea-vessels.json' with { type: 'json' }
import landRepeatersFixture from '../fixtures/land-repeaters.json' with { type: 'json' }
import { installDocsServiceMocks } from './docsService'
import { installSdrManagerLocalMocks } from './sdrManagerLocal'

/** A healthy offline-map status: both sources present, plenty of disk, and a
 *  tiny calibration table so estimates are easy to reason about. Exported for
 *  specs that need to assert against the same numbers. */
export const OFFLINE_MAP_STATUS = {
  basemap_available: true,
  terrain_available: true,
  basemap_max_zoom: 14,
  terrain_max_zoom: 12,
  free_bytes: 50_000_000_000,
  used_bytes: 0,
  sources_configured: true,
  pmtiles_available: true,
  tiers_version: 'e2e-tiers-1',
  avg_tile_bytes: {
    basemap: { '0': 20_000, '6': 20_000, '12': 8_000, '14': 4_000 },
    terrain: { '0': 60_000, '12': 60_000 },
  },
}

/** Every section, as `GET /api/app/sections` lists a full deployment: the
 *  shell loads each as a federation remote from `/remotes/<id>/`. Then the two
 *  SDR Manager services' remotes (ADR 0007): sdr-manager-local's cards on
 *  Settings › SDR (its SDRs in DEVICES, then THIS MACHINE), and
 *  sdr-manager-remote's `radioSites` capability — the Sentinel hosts the
 *  host markers and Settings › SDR's DEVICES card read. */
export const DEPLOYED_SECTIONS = [
  ...['air', 'space', 'sea', 'land', 'sdr'].map((id) => ({
    id,
    kind: 'section',
    remoteEntry: `/remotes/${id}/remoteEntry.js`,
  })),
  {
    id: 'sdr-manager-local',
    kind: 'sdr-manager-local',
    remoteEntry: '/remotes/sdr-manager-local/remoteEntry.js',
  },
  {
    id: 'sdr-manager-remote',
    kind: 'sdr-manager-remote',
    remoteEntry: '/remotes/sdr-manager-remote/remoteEntry.js',
  },
]

/**
 * Install default catch-all API stubs for every Sentinel `/api/**` route.
 *
 * The preview server serves the committed SPA bundle with no Python backend.
 * Any fetch to `/api/**` that the SPA makes during startup would otherwise
 * result in a 404 (Vite preview doesn't proxy to FastAPI). These stubs return
 * the minimal JSON shapes that stores and components expect so the app renders
 * without errors and tests can layer their own per-path overrides on top.
 *
 * Call this in `test.beforeEach` before `page.goto()`. Tests that need
 * specific data override individual routes with their own `page.route()` call
 * AFTER this one — Playwright matches routes in most-recently-registered order
 * so the override wins.
 *
 * WebSocket routes (/ws/sdr/**) must be stubbed separately per-test using
 * `page.routeWebSocket(...)`.
 */
/**
 * Answer the top-level settings fetch (/api/settings) that main.ts seeds the
 * app from: every section enabled, plus the given `app` settings.
 */
async function routeBootSettings(page: Page, appSettings: Record<string, unknown>): Promise<void> {
  await page.route('/api/settings', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        // An ADS-B SDR is chosen, so AIR opens on its map rather than the
        // "no source" card (AIR skips the claim when none is set).
        air: {
          enabled: true,
          offgridSdrSource: { sdr_manager_host_id: 1, sdr_manager_device_id: 'serial:E2E' },
        },
        space: { enabled: true },
        sea: { enabled: true },
        land: { enabled: true },
        sdr: { enabled: true },
        app: appSettings,
      }),
    })
  })
}

/**
 * Turn the alert sound off (it is on by default). Call after
 * installDefaultMocks in a spec that counts AudioContexts: the alert blip has
 * its own, so a notification during the test would add a second.
 */
export async function muteAlertSound(page: Page): Promise<void> {
  await routeBootSettings(page, { notificationSound: false })
}

export async function installDefaultMocks(page: Page): Promise<void> {
  // Map styles are served by FastAPI under /assets, so the preview 404s them and
  // MapLibre never fires `style.load` — and the map controls that hang off it
  // (the Sea vessel layers, their status line and the feed polling) are never
  // created. An empty style loads instantly and needs no tiles, sprites or
  // glyphs, which is all the accessible-surface assertions need. The glob
  // covers MINT (the default), `fiord*` (dark) and `osm-light*`, the light
  // one (OpenStreetMap's default colours).
  const emptyStyle = JSON.stringify({ version: 8, sources: {}, layers: [] })
  await page.route('**/assets/{fiord,osm-light,mint}*.json', (route) => {
    void route.fulfill({ contentType: 'application/json', body: emptyStyle })
  })

  // The sections the shell loads as federation remotes, before it mounts.
  // Stubbed rather than left to `vite preview` (which lists whatever is built)
  // so every spec sees all of them, whatever happens to be in spa-dist/remotes/;
  // remote-down.spec breaks one remote's files to show the stand-in page.
  await page.route('/api/app/sections', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ sections: DEPLOYED_SECTIONS }),
    })
  })

  // The docs component, deployed (as a full install runs it): the
  // /getting-started/ reads the repo's real guides.
  await installDocsServiceMocks(page)

  // This machine's sdr-manager-local, deployed, with one dongle plugged in.
  await installSdrManagerLocalMocks(page)

  // Air-domain live/data endpoints. With a configured Air data source (set in the
  // settings mocks below) the AdsbLiveControl and the app-level alerts service
  // poll these on the /air/ route. Left unmocked, the SPA-fallback HTML response
  // is non-deterministic and — worse — would let stale aircraft/emergency data
  // surface as notifications. Empty payloads keep the alerts panel deterministic.
  //   /api/air/adsb/point/{lat}/{lon}/{radius} → { ac: [] } (note the `ac` key)
  await page.route('**/api/air/adsb/point/**', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ac: [] }) })
  })
  // /api/air/messages is the notifications sync source (notifications store).
  await page.route('**/api/air/messages', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify([]) })
  })
  await page.route('**/api/air/messages/**', (route) => {
    if (route.request().method() !== 'GET') void route.fulfill({ status: 204 })
    else void route.fulfill({ contentType: 'application/json', body: JSON.stringify([]) })
  })
  // Server-pushed alerts (SSE). An empty stream that asks the browser to wait
  // ten minutes before reconnecting, so EventSource stays quiet in tests.
  // Registered after the catch-all above: Playwright tries the newest route first.
  await page.route('**/api/air/messages/stream', (route) => {
    void route.fulfill({ contentType: 'text/event-stream', body: 'retry: 600000\n\n' })
  })
  await page.route('**/api/air/tracking', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify([]) })
  })
  await page.route('**/api/air/tracking/**', (route) => {
    if (route.request().method() !== 'GET') void route.fulfill({ status: 204 })
    else void route.fulfill({ contentType: 'application/json', body: JSON.stringify([]) })
  })

  // Space TLE status — report data present so NoUrlOverlay hides
  await page.route('/api/space/tle/status', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ total: 42, last_updated: null }),
    })
  })

  // Space TLE list — empty by default; tests override this.
  // SpaceFilter expects { satellites: [...] } — a raw array yields satellites = [].
  await page.route('/api/space/tle/list', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ satellites: [] }),
    })
  })

  // Space passes — empty by default. SpacePasses appends lat/lon/hours/etc. query
  // params so match on the path prefix with **. The response shape is
  // { passes: [], satellite_count: 0, computed_at: '' }.
  await page.route('/api/space/passes**', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ passes: [], satellite_count: 0, computed_at: '' }),
    })
  })

  // SDR radios — no radios by default
  await page.route('/api/sdr/radios', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  // SDR frequencies — empty by default
  await page.route('/api/sdr/frequencies', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  // SDR frequency groups — empty by default
  await page.route('/api/sdr/groups', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  // SDR search ranges — empty by default
  await page.route('/api/sdr/search-ranges', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  // SDR recordings — empty by default
  await page.route('/api/sdr/recordings', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })

  // SDR reachability probe — the Settings dot and the radio dropdown poll this
  // per radio; default every radio to reachable so stubbed radios appear online.
  await page.route('/api/sdr/status/*', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ connected: true, reachable: true }),
    })
  })

  // SDR connect/disconnect
  await page.route('/api/sdr/connect', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) })
  })
  await page.route('/api/sdr/disconnect', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) })
  })

  // Sea: the vessel snapshot the map polls and the feed status. Two vessels in
  // the Channel, decoder live.
  const seaVessels = JSON.stringify(seaVesselsFixture)
  await page.route('**/api/sea/vessels**', (route) => {
    void route.fulfill({ contentType: 'application/json', body: seaVessels })
  })
  await page.route('**/api/sea/status', (route) => {
    const { vessels: _vessels, ...feed } = seaVesselsFixture
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify(feed) })
  })
  // UK repeater directory. `repeaters` is the Land map's DEFAULT layer, so the
  // RepeatersControl fetches this on every /land/ visit — left unmocked the SPA
  // fallback HTML would make the map, the REPEATERS list and the accessible
  // data table all empty, and the BAND/MODE chips would never render (the chip
  // rows only list the bands and modes the directory actually carries).
  await page.route('**/api/land/repeaters', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      headers: { 'X-Cache': 'HIT' },
      body: JSON.stringify(landRepeatersFixture),
    })
  })
  // The editable JSON document behind Settings › LAND › REPEATERS.
  await page.route('**/api/land/repeaters/file', (route) => {
    if (route.request().method() !== 'GET') {
      void route.fulfill({ status: 204 })
      return
    }
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ stations: landRepeatersFixture.stations }),
    })
  })

  // Settings catch-all, registered FIRST so the per-namespace routes below
  // (added later) take priority — Playwright matches most-recently-registered
  // first. GET returns an empty object; PUT/DELETE are acknowledged silently.
  await page.route('/api/settings/**', (route) => {
    if (route.request().method() !== 'GET') {
      void route.fulfill({ status: 204 })
    } else {
      void route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
    }
  })

  // AIR and SEA have no online source, so their settings need no URL.
  await page.route('/api/settings/air', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
  })
  await page.route('/api/settings/sea', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ defaultLayers: ['vessels', 'vesselLabels'] }),
    })
  })
  // Land is URL-less too (its APRS comes from the decoder or a KISS TNC).
  await page.route('/api/settings/land', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
  })
  // Space gates on the TLE database (see /api/space/tle/status above), not a URL,
  // so its namespace stays empty. SDR and app have no NoUrlOverlay.
  await page.route('/api/settings/space', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
  })
  await page.route('/api/settings/sdr', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
  })
  await page.route('/api/settings/app', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify({}) })
  })
  // Live config-file status, polled by useConfigFileSync. A constant
  // external_edit_at means "never edited on disk", so tests never reload.
  await page.route('/api/settings/config/file-status', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        path: '/app/backend/data/sentinel_config.json',
        syncing: true,
        external_edit_at: 0,
      }),
    })
  })
  // Top-level settings fetch (/api/settings) — used by main.ts to seed enabled
  // domains and other bootstrap data. Return all 5 domains enabled so the full
  // navigation renders whatever each section's own default is.
  await routeBootSettings(page, {})

  // Offline map downloads. App.vue fetches status + regions on every load and
  // the offline styles/terrain read tiles through the resolver endpoints, so
  // every spec needs these answered. No downloaded regions; empty tiles (204).
  // offline-maps.spec.ts overrides regions/create/delete with its own routes.
  await page.route('/api/offline-map/status', (route) => {
    void route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(OFFLINE_MAP_STATUS),
    })
  })
  await page.route('/api/offline-map/regions', (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify([]) })
  })
  await page.route('**/api/offline-map/{basemap,terrain}/**', (route) => {
    void route.fulfill({ status: 204 })
  })
}
