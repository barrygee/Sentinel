import { describe, it, expect, vi } from 'vitest'

// Same coverage-merge reasoning as SettingsPanel.spec: these two own large
// sub-trees covered by their own specs, so stand-ins keep a second,
// differently-offset coverage record out of this worker.
vi.mock('@/components/shared/settings/ExportAllControl.vue', () => ({
  default: { name: 'ExportAllControl' },
}))
vi.mock('@/components/shared/settings/offline-maps/OfflineMapsSettings.vue', () => ({
  default: { name: 'OfflineMapsSettings' },
}))
// So Secure Connection's summary can be read for an HTTPS page too (jsdom's is HTTP).
vi.mock('@/components/shared/settings/pageLocation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/shared/settings/pageLocation')>()),
  isPageEncrypted: vi.fn(() => false),
}))

import type { SettingControl } from '@sentinel/shell-api/types/settings'
import { getSettingItems, getSettingsSections } from '@sentinel/shell-api/shell/settingsRegistry'
import '@/components/shared/settings/appSettings'
import { registerAirSettings } from '@sentinel/section-air/settings'
import { registerSpaceSettings } from '@sentinel/section-space/settings'
import { registerSeaSettings } from '@sentinel/section-sea/settings'
import { registerCommsSettings } from '@sentinel/section-comms/settings'
import { registerSdrSettings } from '@sentinel/section-sdr/settings'
import { registerRadioSettings } from '@sentinel/radio/settings'
import { registerSdrManagerLocalSettings } from '@sentinel/sdr-manager-local/settings'
import AdsbSdrSourceControl from '@sentinel/section-air/settings/AdsbSdrSourceControl.vue'
import AircraftIconStyleControl from '@sentinel/section-air/settings/AircraftIconStyleControl.vue'
import AdsbTagFieldsControl from '@sentinel/section-air/settings/AdsbTagFieldsControl.vue'
import SquawkWatchIntervalControl from '@sentinel/section-air/settings/SquawkWatchIntervalControl.vue'
import AprsLabelFieldsControl from '@sentinel/section-comms/settings/AprsLabelFieldsControl.vue'
import AprsSdrSourceControl from '@sentinel/section-comms/settings/AprsSdrSourceControl.vue'
import ConfigCurrentControl from '@/components/shared/settings/ConfigCurrentControl.vue'
import MachineNameControl from '@/components/shared/settings/MachineNameControl.vue'
import ExportAllControl from '@/components/shared/settings/ExportAllControl.vue'
import HttpsControl from '@/components/shared/settings/HttpsControl.vue'
import JsonDataControl from '@sentinel/shell-api/settings/JsonDataControl.vue'
import CommsAprsChannelControl from '@sentinel/section-comms/settings/CommsAprsChannelControl.vue'
import CommsAprsKissServerControl from '@sentinel/section-comms/settings/CommsAprsKissServerControl.vue'
import CommsAprsRetentionControl from '@sentinel/section-comms/settings/CommsAprsRetentionControl.vue'
import CommsMeshBrokersControl from '@sentinel/section-comms/settings/CommsMeshBrokersControl.vue'
import CommsMeshCompanionControl from '@sentinel/section-comms/settings/CommsMeshCompanionControl.vue'
import CommsMeshScopesControl from '@sentinel/section-comms/settings/CommsMeshScopesControl.vue'
import CommsMeshNodesShownControl from '@sentinel/section-comms/settings/CommsMeshNodesShownControl.vue'
import CommsMeshRetentionControl from '@sentinel/section-comms/settings/CommsMeshRetentionControl.vue'
import CommsMeshSendingControl from '@sentinel/section-comms/settings/CommsMeshSendingControl.vue'
import CommsMeshLinksControl from '@sentinel/section-comms/settings/CommsMeshLinksControl.vue'
import CommsMeshUncertainHopsControl from '@sentinel/section-comms/settings/CommsMeshUncertainHopsControl.vue'
import CommsMeshTrafficControl from '@sentinel/section-comms/settings/CommsMeshTrafficControl.vue'
import LocationControl from '@/components/shared/settings/LocationControl.vue'
import MapBasemapLayersControl from '@/components/shared/settings/MapBasemapLayersControl.vue'
import MapLayersControl from '@sentinel/section-air/settings/MapLayersControl.vue'
import MapThemeControl from '@/components/shared/settings/MapThemeControl.vue'
import NotificationSoundControl from '@/components/shared/settings/NotificationSoundControl.vue'
import NotificationSubscriptionsControl from '@/components/shared/settings/NotificationSubscriptionsControl.vue'
import OfflineMapsSettings from '@/components/shared/settings/offline-maps/OfflineMapsSettings.vue'
import OverheadAlertsControl from '@sentinel/section-air/settings/OverheadAlertsControl.vue'
import RangeRingOriginControl from '@/components/shared/settings/RangeRingOriginControl.vue'
import CommsRepeatersUpdateControl from '@sentinel/section-comms/settings/CommsRepeatersUpdateControl.vue'
import MeshLabelFieldsControl from '@sentinel/section-comms/settings/MeshLabelFieldsControl.vue'
import RepeaterLabelFieldsControl from '@sentinel/section-comms/settings/RepeaterLabelFieldsControl.vue'
import SdrDevicesControl from '@sentinel/radio/settings/SdrDevicesControl.vue'
import SdrOptionsControl from '@sentinel/section-sdr/settings/SdrOptionsControl.vue'
import SeaAisSdrSourceControl from '@sentinel/section-sea/settings/SeaAisSdrSourceControl.vue'
import SeaLabelFieldsControl from '@sentinel/section-sea/settings/SeaLabelFieldsControl.vue'
import SeaMapLayersControl from '@sentinel/section-sea/settings/SeaMapLayersControl.vue'
import ConsolePasswordControl from '@sentinel/sdr-manager-local/components/auth/ConsolePasswordControl.vue'
import PrivateAccessControl from '@sentinel/sdr-manager-local/components/privateAccess/PrivateAccessControl.vue'
import ConfigTransferControl from '@sentinel/sdr-manager-local/components/config/ConfigTransferControl.vue'
import SpaceHoverPreviewControl from '@sentinel/section-space/settings/SpaceHoverPreviewControl.vue'
import SpaceTleDatabaseControl from '@sentinel/section-space/settings/SpaceTleDatabaseControl.vue'
import SpaceTleManualControl from '@sentinel/section-space/settings/SpaceTleManualControl.vue'
import SpaceTleUrlControl from '@sentinel/section-space/settings/SpaceTleUrlControl.vue'

// Each section's Settings nav entry and items, as its register() adds them at boot.
registerAirSettings()
registerSpaceSettings()
registerSeaSettings()
registerCommsSettings()
registerSdrSettings()
registerRadioSettings()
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
  ['air', 'air-offgrid-sdr-source', { component: AdsbSdrSourceControl, emits: ['stage'] }],
  [
    'air',
    'air-offgrid-squawk-watch-interval',
    {
      component: SquawkWatchIntervalControl,
      inline: true,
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
  ['space', 'space-tle-url', { component: SpaceTleUrlControl, emits: ['stage'], layout: 'half' }],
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
  ['sea', 'sea-ais-sdr-source', { component: SeaAisSdrSourceControl, emits: ['stage'] }],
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
    'comms',
    'comms-mesh-companion',
    { component: CommsMeshCompanionControl, emits: ['stage'], layout: 'full' },
  ],
  ['comms', 'comms-mesh-sending', { component: CommsMeshSendingControl, layout: 'full' }],
  ['comms', 'comms-mesh-scopes', { component: CommsMeshScopesControl, layout: 'full' }],
  [
    'comms',
    'comms-mesh-brokers',
    { component: CommsMeshBrokersControl, emits: ['stage'], layout: 'full' },
  ],
  ['comms', 'comms-mesh-traffic', { component: CommsMeshTrafficControl, emits: ['stage'] }],
  [
    'comms',
    'comms-mesh-retention',
    { component: CommsMeshRetentionControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'comms',
    'comms-mesh-nodes-shown',
    { component: CommsMeshNodesShownControl, inline: true, emits: ['stage', 'commit'] },
  ],
  ['comms', 'comms-mesh-links', { component: CommsMeshLinksControl, emits: ['stage'] }],
  [
    'comms',
    'comms-mesh-uncertain-hops',
    { component: CommsMeshUncertainHopsControl, emits: ['stage'] },
  ],
  [
    'comms',
    'comms-mesh-label-fields',
    { component: MeshLabelFieldsControl, emits: ['stage'], layout: 'half' },
  ],
  ['comms', 'comms-aprs-sdr-source', { component: AprsSdrSourceControl, emits: ['stage'] }],
  [
    'comms',
    'comms-aprs-channel',
    { component: CommsAprsChannelControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'comms',
    'comms-aprs-kiss-server',
    { component: CommsAprsKissServerControl, emits: ['stage', 'commit'] },
  ],
  [
    'comms',
    'comms-aprs-retention',
    { component: CommsAprsRetentionControl, inline: true, emits: ['stage', 'commit'] },
  ],
  [
    'comms',
    'comms-aprs-label-fields',
    { component: AprsLabelFieldsControl, emits: ['stage'], layout: 'half' },
  ],
  [
    'comms',
    'comms-repeater-label-fields',
    { component: RepeaterLabelFieldsControl, emits: ['stage'], layout: 'half' },
  ],
  ['comms', 'comms-repeaters-update', { component: CommsRepeatersUpdateControl }],
  [
    'comms',
    'comms-repeaters-file',
    {
      component: JsonDataControl,
      props: {
        getUrl: '/api/comms/repeaters/file',
        postUrl: '/api/comms/repeaters/file',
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
      { key: 'comms', label: 'COMMS', order: 40, domain: true },
      { key: 'sdr', label: 'SDR', order: 50, domain: false },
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
    const { isPageEncrypted } = await import('@/components/shared/settings/pageLocation')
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
