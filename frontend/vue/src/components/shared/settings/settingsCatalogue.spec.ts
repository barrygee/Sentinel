import { describe, it, expect, vi } from 'vitest'

// Same coverage-merge reasoning as SettingsPanel.spec: these two own large
// sub-trees covered by their own specs, so stand-ins keep a second,
// differently-offset coverage record out of this worker.
vi.mock('./ExportAllControl.vue', () => ({ default: { name: 'ExportAllControl' } }))
vi.mock('./offline-maps/OfflineMapsSettings.vue', () => ({
  default: { name: 'OfflineMapsSettings' },
}))
// So Secure Connection's summary can be read for an HTTPS page too (jsdom's is HTTP).
vi.mock('./pageLocation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./pageLocation')>()),
  isPageEncrypted: vi.fn(() => false),
}))

import type { SettingControl } from '@sentinel/shell-api/types/settings'
import { getSettingItems, getSettingsSections } from '@sentinel/shell-api/shell/settingsRegistry'
import './appSettings'
import { registerAirSettings } from '@sentinel/section-air/settings'
import { registerSpaceSettings } from '@sentinel/section-space/settings'
import { registerSeaSettings } from '@sentinel/section-sea/settings'
import { registerLandSettings } from '@sentinel/section-land/settings'
import { registerSdrSettings } from '@sentinel/section-sdr/settings'
import { registerSdrManagerLocalSettings } from '@sentinel/sdr-manager-local/settings'
import AdsbSdrSourceControl from '@sentinel/section-air/settings/AdsbSdrSourceControl.vue'
import AircraftIconStyleControl from '@sentinel/section-air/settings/AircraftIconStyleControl.vue'
import AdsbTagFieldsControl from '@sentinel/section-air/settings/AdsbTagFieldsControl.vue'
import SquawkWatchIntervalControl from '@sentinel/section-air/settings/SquawkWatchIntervalControl.vue'
import RefreshIntervalControl from '@sentinel/section-air/settings/RefreshIntervalControl.vue'
import OnlineQuotaUsageControl from '@sentinel/section-air/settings/OnlineQuotaUsageControl.vue'
import OnlineDailyCallLimitControl from '@sentinel/section-air/settings/OnlineDailyCallLimitControl.vue'
import AprsLabelFieldsControl from '@sentinel/section-land/settings/AprsLabelFieldsControl.vue'
import AprsSdrSourceControl from '@sentinel/section-land/settings/AprsSdrSourceControl.vue'
import ConfigCurrentControl from './ConfigCurrentControl.vue'
import ConnectivityToggle from './ConnectivityToggle.vue'
import MachineNameControl from './MachineNameControl.vue'
import ExportAllControl from './ExportAllControl.vue'
import HttpsControl from './HttpsControl.vue'
import JsonDataControl from '@sentinel/shell-api/settings/JsonDataControl.vue'
import LandAprsChannelControl from '@sentinel/section-land/settings/LandAprsChannelControl.vue'
import LandAprsCallsignControl from '@sentinel/section-land/settings/LandAprsCallsignControl.vue'
import LandAprsRangeOriginControl from '@sentinel/section-land/settings/LandAprsRangeOriginControl.vue'
import LandAprsRangeControl from '@sentinel/section-land/settings/LandAprsRangeControl.vue'
import LandAprsIsServerControl from '@sentinel/section-land/settings/LandAprsIsServerControl.vue'
import LandAprsKissServerControl from '@sentinel/section-land/settings/LandAprsKissServerControl.vue'
import LandRefreshIntervalControl from '@sentinel/section-land/settings/LandRefreshIntervalControl.vue'
import LandAprsRetentionControl from '@sentinel/section-land/settings/LandAprsRetentionControl.vue'
import LocationControl from './LocationControl.vue'
import MapBasemapLayersControl from './MapBasemapLayersControl.vue'
import MapLayersControl from '@sentinel/section-air/settings/MapLayersControl.vue'
import MapThemeControl from './MapThemeControl.vue'
import NotificationSoundControl from './NotificationSoundControl.vue'
import NotificationSubscriptionsControl from './NotificationSubscriptionsControl.vue'
import OfflineMapsSettings from './offline-maps/OfflineMapsSettings.vue'
import OnlineSourceControl from '@sentinel/shell-api/settings/OnlineSourceControl.vue'
import OverheadAlertsControl from '@sentinel/section-air/settings/OverheadAlertsControl.vue'
import RangeRingOriginControl from './RangeRingOriginControl.vue'
import RepeaterLabelFieldsControl from '@sentinel/section-land/settings/RepeaterLabelFieldsControl.vue'
import SdrDevicesControl from '@sentinel/section-sdr/settings/SdrDevicesControl.vue'
import SdrOptionsControl from '@sentinel/section-sdr/settings/SdrOptionsControl.vue'
import SeaAisKeyControl from '@sentinel/section-sea/settings/SeaAisKeyControl.vue'
import SeaAisSdrSourceControl from '@sentinel/section-sea/settings/SeaAisSdrSourceControl.vue'
import SeaCoverageAreaControl from '@sentinel/section-sea/settings/SeaCoverageAreaControl.vue'
import SeaLabelFieldsControl from '@sentinel/section-sea/settings/SeaLabelFieldsControl.vue'
import SeaMapLayersControl from '@sentinel/section-sea/settings/SeaMapLayersControl.vue'
import ConsolePasswordControl from '@sentinel/sdr-manager-local/components/auth/ConsolePasswordControl.vue'
import PrivateAccessControl from '@sentinel/sdr-manager-local/components/privateAccess/PrivateAccessControl.vue'
import ConfigTransferControl from '@sentinel/sdr-manager-local/components/config/ConfigTransferControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'
import SpaceHoverPreviewControl from '@sentinel/section-space/settings/SpaceHoverPreviewControl.vue'
import SpaceTleDatabaseControl from '@sentinel/section-space/settings/SpaceTleDatabaseControl.vue'
import SpaceTleManualControl from '@sentinel/section-space/settings/SpaceTleManualControl.vue'
import SpaceTleOnlineControl from '@sentinel/section-space/settings/SpaceTleOnlineControl.vue'

// Each section's Settings nav entry and items, as its register() adds them at boot.
registerAirSettings()
registerSpaceSettings()
registerSeaSettings()
registerLandSettings()
registerSdrSettings()
// sdr-manager-local registers after the SDR section here, as it may at boot;
// its cards still land inside App Settings' ACCESS and CONFIGURATION groups
// (positions). Its SDRs and sdr-manager-remote's hosts add no cards: both are
// listed in the radios card, through capabilities.
registerSdrManagerLocalSettings()

/**
 * The full Settings catalogue as the sections register it (F3). This pins
 * which control edits each setting, with which props, which panel events it
 * uses and its card layout — what `SettingRow`'s type dispatch and layout
 * sets used to decide — so moving a setting between modules can't silently
 * change how it is edited.
 */
const EXPECTED: Array<[section: string, id: string, control: SettingControl]> = [
  ['app', 'connectivity-mode', { component: ConnectivityToggle, emits: ['stage'], inline: true }],
  ['app', 'map-theme', { component: MapThemeControl, emits: ['stage'], inline: true }],
  [
    'app',
    'notification-sound',
    { component: NotificationSoundControl, emits: ['stage'], inline: true },
  ],
  [
    'app',
    'notification-subscriptions',
    { component: NotificationSubscriptionsControl, emits: ['stage'] },
  ],
  [
    'app',
    'machine-name',
    { component: MachineNameControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'app',
    'location',
    { component: LocationControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'app',
    'map-basemap-layers',
    { component: MapBasemapLayersControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'app',
    'range-ring-origin',
    { component: RangeRingOriginControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  ['app', 'offline-maps', { component: OfflineMapsSettings, layout: 'full', naturalHeight: true }],
  // ACCESS: sdr-manager-local's password and allowed Sentinels around core's
  // Secure Connection, pinned by position. No hotspot: SDR Manager-only mode's.
  [
    'app',
    'sdr-manager-local-console-password',
    {
      component: ConsolePasswordControl,
      props: { signInHere: true },
      layout: 'half',
      naturalHeight: true,
      collapsible: {},
    },
  ],
  [
    'app',
    'sdr-manager-local-private-access',
    { component: PrivateAccessControl, layout: 'half', naturalHeight: true, collapsible: {} },
  ],
  [
    'app',
    'https',
    {
      component: HttpsControl,
      layout: 'full',
      naturalHeight: true,
      collapsible: {},
    },
  ],
  // CONFIGURATION: core's export and settings file, then this machine's SDR Manager file.
  ['app', 'export-all', { component: ExportAllControl }],
  [
    'app',
    'config-current',
    {
      component: ConfigCurrentControl,
      emits: ['stage'],
      layout: 'full',
      naturalHeight: true,
      collapsible: { lazy: true },
    },
  ],
  [
    'app',
    'sdr-manager-local-configuration',
    {
      component: ConfigTransferControl,
      emits: ['stage'],
      layout: 'half',
      naturalHeight: true,
      collapsible: { lazy: true },
    },
  ],
  [
    'air',
    'air-source-override',
    { component: SourceOverrideControl, inline: true, props: { ns: 'air' }, emits: ['stage'] },
  ],
  ['air', 'air-offgrid-sdr-source', { component: AdsbSdrSourceControl, emits: ['stage'] }],
  [
    'air',
    'air-offgrid-squawk-watch-interval',
    {
      component: SquawkWatchIntervalControl,
      inline: true,
      props: { mode: 'offgrid' },
      emits: ['stage', 'commit'],
    },
  ],
  [
    'air',
    'air-online-source',
    {
      component: OnlineSourceControl,
      props: { ns: 'air', defaultUrl: 'https://api.adsb.lol/v2' },
      emits: ['stage', 'commit'],
    },
  ],
  [
    'air',
    'air-online-quota-usage',
    { component: OnlineQuotaUsageControl, layout: 'full', naturalHeight: true },
  ],
  [
    'air',
    'air-refresh-interval',
    { component: RefreshIntervalControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'air',
    'air-online-daily-call-limit',
    { component: OnlineDailyCallLimitControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'air',
    'air-online-squawk-watch-interval',
    {
      component: SquawkWatchIntervalControl,
      inline: true,
      props: { mode: 'online' },
      emits: ['stage', 'commit'],
    },
  ],
  [
    'air',
    'map-layers',
    { component: MapLayersControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'air',
    'air-aircraft-icon-style',
    { component: AircraftIconStyleControl, inline: true, emits: ['stage'] },
  ],
  ['air', 'air-tag-fields', { component: AdsbTagFieldsControl, emits: ['stage'], layout: 'half' }],
  [
    'air',
    'air-overhead-alerts',
    { component: OverheadAlertsControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'space',
    'space-source-override',
    { component: SourceOverrideControl, inline: true, props: { ns: 'space' }, emits: ['stage'] },
  ],
  ['space', 'space-online-source', { component: SpaceTleOnlineControl, layout: 'half' }],
  ['space', 'space-manual-tle', { component: SpaceTleManualControl, layout: 'half' }],
  ['space', 'space-tle-database', { component: SpaceTleDatabaseControl, layout: 'half' }],
  [
    'space',
    'space-sat-radio-file',
    {
      component: JsonDataControl,
      props: {
        getUrl: '/api/space/radio/file',
        postUrl: '/api/space/radio/file',
        filename: 'satellite_radio.json',
      },
      emits: ['stage'],
      layout: 'full',
    },
  ],
  [
    'space',
    'space-filter-hover-preview',
    { component: SpaceHoverPreviewControl, emits: ['stage'], layout: 'half' },
  ],
  [
    'sea',
    'sea-source-override',
    { component: SourceOverrideControl, inline: true, props: { ns: 'sea' }, emits: ['stage'] },
  ],
  ['sea', 'sea-ais-sdr-source', { component: SeaAisSdrSourceControl, emits: ['stage'] }],
  [
    'sea',
    'sea-online-source',
    {
      component: OnlineSourceControl,
      props: { ns: 'sea', defaultUrl: 'wss://stream.aisstream.io/v0/stream' },
      emits: ['stage', 'commit'],
    },
  ],
  [
    'sea',
    'sea-ais-key',
    {
      component: SeaAisKeyControl,
      emits: ['stage', 'commit'],
      layout: 'half',
      naturalHeight: true,
    },
  ],
  [
    'sea',
    'sea-coverage-area',
    { component: SeaCoverageAreaControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'sea',
    'sea-map-layers',
    { component: SeaMapLayersControl, emits: ['stage'], layout: 'half', naturalHeight: true },
  ],
  [
    'sea',
    'sea-label-fields',
    { component: SeaLabelFieldsControl, emits: ['stage'], layout: 'half' },
  ],
  [
    'land',
    'land-source-override',
    { component: SourceOverrideControl, inline: true, props: { ns: 'land' }, emits: ['stage'] },
  ],
  ['land', 'land-aprs-sdr-source', { component: AprsSdrSourceControl, emits: ['stage'] }],
  [
    'land',
    'land-aprs-channel',
    { component: LandAprsChannelControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-aprs-kiss-server',
    { component: LandAprsKissServerControl, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-aprs-is-server',
    { component: LandAprsIsServerControl, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-aprs-callsign',
    { component: LandAprsCallsignControl, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-refresh-interval',
    { component: LandRefreshIntervalControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-aprs-range-origin',
    {
      component: LandAprsRangeOriginControl,
      emits: ['stage'],
      layout: 'half',
      naturalHeight: true,
    },
  ],
  [
    'land',
    'land-aprs-range',
    { component: LandAprsRangeControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-aprs-retention',
    { component: LandAprsRetentionControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'land',
    'land-aprs-label-fields',
    { component: AprsLabelFieldsControl, emits: ['stage'], layout: 'half' },
  ],
  [
    'land',
    'land-repeater-label-fields',
    { component: RepeaterLabelFieldsControl, emits: ['stage'], layout: 'half' },
  ],
  [
    'land',
    'land-repeaters-file',
    {
      component: JsonDataControl,
      props: {
        getUrl: '/api/land/repeaters/file',
        postUrl: '/api/land/repeaters/file',
        filename: 'uk_repeaters.json',
      },
      emits: ['stage'],
      layout: 'full',
    },
  ],
  ['sdr', 'sdr-devices', { component: SdrDevicesControl, emits: ['stage'], layout: 'half' }],
  [
    'sdr',
    'sdr-options',
    { component: SdrOptionsControl, emits: ['stage', 'commit'], layout: 'half' },
  ],
  [
    'sdr',
    'sdr-frequencies-file',
    {
      component: JsonDataControl,
      props: {
        getUrl: '/api/sdr/data/frequencies',
        postUrl: '/api/sdr/data/frequencies',
        filename: 'sdr_frequencies.json',
      },
      emits: ['stage'],
      layout: 'half-stacked',
    },
  ],
  [
    'sdr',
    'sdr-bandplan-file',
    {
      component: JsonDataControl,
      props: {
        getUrl: '/api/sdr/data/bandplan',
        postUrl: '/api/sdr/data/bandplan',
        filename: 'sdr_bandplan.json',
      },
      emits: ['stage'],
      layout: 'half-stacked',
    },
  ],
]

describe('Settings catalogue', () => {
  it('offers the core section and every domain section, in nav order, with no SDR Manager page', () => {
    expect(getSettingsSections()).toEqual([
      { key: 'app', label: 'App Settings', order: 0, domain: false },
      { key: 'air', label: 'AIR', order: 10, domain: true },
      { key: 'space', label: 'SPACE', order: 20, domain: true },
      { key: 'sea', label: 'SEA', order: 30, domain: true },
      { key: 'land', label: 'LAND', order: 40, domain: true },
      { key: 'sdr', label: 'SDR', order: 50, domain: true },
    ])
  })

  it('lists every setting, section by section, in order', () => {
    expect(getSettingItems().map((item) => [item.section, item.id])).toEqual(
      EXPECTED.map(([section, id]) => [section, id]),
    )
  })

  it.each(EXPECTED)('%s / %s is edited by the right control', async (_section, id, control) => {
    const item = getSettingItems().find((candidate) => candidate.id === id)!
    // The map's settings are async components (they load map-kit): compare the
    // component the loader resolves to. Vue unwraps a real module's default
    // export, but not a vi.mock stand-in's.
    const asyncLoader = (
      item.control.component as { __asyncLoader?: () => Promise<{ default?: unknown }> }
    ).__asyncLoader
    const loaded = asyncLoader ? await asyncLoader() : undefined
    const component = loaded ? (loaded.default ?? loaded) : item.control.component
    expect({ ...item.control, component }).toEqual(control)
  })

  it('shows the data source settings only in the mode they belong to', () => {
    const modes = Object.fromEntries(
      getSettingItems()
        .filter((item) => item.sourceMode)
        .map((item) => [item.id, item.sourceMode]),
    )
    expect(modes).toEqual({
      'air-offgrid-sdr-source': 'offgrid',
      'air-offgrid-squawk-watch-interval': 'offgrid',
      'air-online-source': 'online',
      'air-online-quota-usage': 'online',
      'air-refresh-interval': 'online',
      'air-online-daily-call-limit': 'online',
      'air-online-squawk-watch-interval': 'online',
      'space-online-source': 'online',
      'space-manual-tle': 'offgrid',
      'sea-ais-sdr-source': 'offgrid',
      'sea-online-source': 'online',
      'sea-ais-key': 'online',
      'sea-coverage-area': 'online',
      'land-aprs-sdr-source': 'offgrid',
      'land-aprs-channel': 'offgrid',
      'land-aprs-kiss-server': 'offgrid',
      'land-aprs-is-server': 'online',
      'land-refresh-interval': 'online',
      'land-aprs-callsign': 'online',
      'land-aprs-range-origin': 'online',
      'land-aprs-range': 'online',
    })
  })

  it('keeps this machine’s certificate in one Secure Connection card under ACCESS', () => {
    const items = getSettingItems()
    const certificate = items.find((item) => item.id === 'https')!
    expect(certificate).toMatchObject({
      label: 'Secure Connection (HTTPS)',
      groupLabel: 'ACCESS',
    })
    // The words the old Certificate cards were found by.
    for (const word of ['certificate', 'fingerprint', 'sha-256', 'sdr manager', 'https']) {
      expect(certificate.searchTerms).toContain(word)
    }
  })

  it('groups App Settings by what users look for, every card naming its group', () => {
    const groups = getSettingItems()
      .filter((item) => item.section === 'app')
      .map((item) => [item.id, item.groupLabel])
    expect(groups).toEqual(
      expect.arrayContaining([
        ['machine-name', 'NAME & LOCATION'],
        ['location', 'NAME & LOCATION'],
        ['sdr-manager-local-console-password', 'ACCESS'],
        ['sdr-manager-local-private-access', 'ACCESS'],
        ['https', 'ACCESS'],
        ['export-all', 'CONFIGURATION'],
        ['config-current', 'CONFIGURATION'],
        ['sdr-manager-local-configuration', 'CONFIGURATION'],
      ]),
    )
  })

  it('finds the renamed cards by their old names too', () => {
    const terms = (id: string) => getSettingItems().find((item) => item.id === id)!.searchTerms
    expect(terms('config-current')).toContain('application config')
    expect(terms('export-all')).toContain('configuration')
    expect(terms('sdr-manager-local-console-password')).toContain('console password')
    expect(terms('sdr-manager-local-private-access')).toContain('private access')
  })

  // The folded card shows only its title: whether the page is encrypted is
  // said by the ACCESS attention notice instead, not a summary beside it.
  it('folds Secure Connection with no summary beside its title', () => {
    const collapsible = getSettingItems().find((item) => item.id === 'https')!.control.collapsible
    expect(collapsible).toBeDefined()
    expect(collapsible!.summary).toBeUndefined()
  })

  it('flags Secure Connection for attention only while the page is unencrypted', async () => {
    const { isPageEncrypted } = await import('./pageLocation')
    const attention = getSettingItems().find((item) => item.id === 'https')!.attention!
    vi.mocked(isPageEncrypted).mockReturnValue(false)
    expect(attention()).toMatch(/isn’t encrypted/)
    vi.mocked(isPageEncrypted).mockReturnValue(true)
    expect(attention()).toBeUndefined()
  })

  it('flags no other setting for attention', () => {
    expect(
      getSettingItems()
        .filter((item) => item.attention)
        .map((item) => item.id),
    ).toEqual(['https'])
  })

  it('labels every item with its section’s nav label', () => {
    const labels = new Map(getSettingsSections().map((section) => [section.key, section.label]))
    for (const item of getSettingItems()) expect(item.sectionLabel).toBe(labels.get(item.section))
  })
})
