import type { Page } from '@playwright/test'
import {
  DEPLOYED_SECTIONS as PLATFORM_REMOTES,
  installDefaultMocks,
} from '../../sentinel/frontend/vue/e2e/support/mockApi'
import commsRepeatersFixture from '../../sections/comms/e2e/fixtures/comms-repeaters.json' with { type: 'json' }
import seaVesselsFixture from '../../sections/sea/e2e/fixtures/sea-vessels.json' with { type: 'json' }

export { OFFLINE_MAP_STATUS } from '../../sentinel/frontend/vue/e2e/support/mockApi'
export { waitForShellHydration } from '../../sentinel/frontend/vue/e2e/support/hydrationGate'
export {
  clearPersistedState,
  seedNotifications,
  seedSidebarOpen,
  seedSidebarTabMap,
} from '../../sentinel/frontend/vue/e2e/support/seedStore'
export {
  openSettingsGroup,
  openSettingsGroups,
} from '../../sentinel/frontend/vue/e2e/support/settingsGroups'

/** What `GET /api/app/sections` lists for Sentinel: the five sections, then the platform's remotes. */
export const DEPLOYED_SECTIONS = [
  ...['air', 'space', 'sea', 'comms', 'sdr'].map((id) => ({
    id,
    kind: 'section',
    remoteEntry: `/remotes/${id}/remoteEntry.js`,
  })),
  ...PLATFORM_REMOTES,
]

/** Answers `path` with `body` as JSON. */
async function fulfillJson(page: Page, path: string, body: unknown): Promise<void> {
  await page.route(path, (route) => {
    void route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

/** Answers the settings the app reads when it starts: every section on, plus the given `app` settings. */
async function serveBootSettings(page: Page, appSettings: Record<string, unknown>): Promise<void> {
  await fulfillJson(page, '/api/settings', {
    // An ADS-B SDR is chosen, so Air opens on its map and not on the "No SDR configured" card.
    air: {
      enabled: true,
      offgridSdrSource: { sdr_manager_host_id: 1, sdr_manager_device_id: 'serial:E2E' },
    },
    space: { enabled: true },
    sea: { enabled: true },
    comms: { enabled: true },
    sdr: { enabled: true },
    app: appSettings,
  })
}

/**
 * The backend of Sentinel, as its browser specs see it: the platform's stubs,
 * with the five sections and an answer to what each asks when it opens. A spec
 * changes that with `page.route()` after this.
 */
export async function installSentinelAppMocks(page: Page): Promise<void> {
  await installDefaultMocks(page)

  await fulfillJson(page, '/api/app/sections', { sections: DEPLOYED_SECTIONS })
  await serveBootSettings(page, {})

  await fulfillJson(page, '**/api/air/adsb/point/**', { ac: [] })

  // Satellites are loaded, so Space opens on its map and not on the "no data" card.
  await fulfillJson(page, '/api/space/tle/status', { total: 42, last_updated: null })
  await fulfillJson(page, '/api/space/tle/list', { satellites: [] })
  await fulfillJson(page, '/api/space/passes**', {
    passes: [],
    satellite_count: 0,
    computed_at: '',
  })

  const { vessels: _vessels, ...feed } = seaVesselsFixture
  await fulfillJson(page, '**/api/sea/vessels**', seaVesselsFixture)
  await fulfillJson(page, '**/api/sea/status', feed)
  await fulfillJson(page, '/api/settings/sea', { defaultLayers: ['vessels', 'vesselLabels'] })

  await fulfillJson(page, '**/api/comms/repeaters', commsRepeatersFixture)
  await fulfillJson(page, '**/api/comms/repeaters/file', {
    stations: commsRepeatersFixture.stations,
  })

  for (const list of ['frequencies', 'groups', 'search-ranges', 'recordings'])
    await fulfillJson(page, `/api/sdr/${list}`, [])
  for (const command of ['connect', 'disconnect'])
    await fulfillJson(page, `/api/sdr/${command}`, { ok: true })
}

/**
 * Turns the alert sound off (it is on by default). Call after
 * `installSentinelAppMocks` in a spec that counts AudioContexts: the alert blip
 * has its own, so a notification during the test would add a second.
 */
export async function muteAlertSound(page: Page): Promise<void> {
  await serveBootSettings(page, { notificationSound: false })
}
