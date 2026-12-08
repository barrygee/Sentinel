import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import AprsLabelFieldsControl from './settings/AprsLabelFieldsControl.vue'
import AprsSdrSourceControl from './settings/AprsSdrSourceControl.vue'
import JsonDataControl from '@sentinel/shell-api/settings/JsonDataControl.vue'
import LandAprsChannelControl from './settings/LandAprsChannelControl.vue'
import LandAprsCallsignControl from './settings/LandAprsCallsignControl.vue'
import LandAprsRangeOriginControl from './settings/LandAprsRangeOriginControl.vue'
import LandAprsRangeControl from './settings/LandAprsRangeControl.vue'
import LandAprsIsServerControl from './settings/LandAprsIsServerControl.vue'
import LandAprsKissServerControl from './settings/LandAprsKissServerControl.vue'
import LandRefreshIntervalControl from './settings/LandRefreshIntervalControl.vue'
import LandAprsRetentionControl from './settings/LandAprsRetentionControl.vue'
import RepeaterLabelFieldsControl from './settings/RepeaterLabelFieldsControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'

/**
 * LAND's Settings section (F3): the section-wide Source Override under DATA SOURCES; then
 * APRS, which holds its own data sources (online APRS-IS or the off-grid SDR and its channel)
 * beside its labels and retention, so later feature-specific sources sit in their own groups;
 * then repeater labels and the repeater directory file.
 */
export function registerLandSettings(): void {
  registerSettingsSection({ key: 'land', label: 'LAND', order: 40, domain: true })

  registerSettingItems([
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-source-override',
      label: 'Source Override',
      desc: 'Overrides the app-wide Connectivity Mode for this section',
      searchTerms: 'aprs connectivity online off grid offgrid source mode aprs-is',
      control: {
        component: SourceOverrideControl,
        inline: true,
        props: { ns: 'land' },
        emits: ['stage'],
      },
      groupLabel: 'DATA SOURCES',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-sdr-source',
      label: 'Off Grid APRS SDR',
      desc: 'The SDR that receives APRS off grid',
      searchTerms: 'aprs radio receiver direwolf packet land map layer off grid',
      control: { component: AprsSdrSourceControl, emits: ['stage'] },
      groupLabel: 'APRS',
      sourceMode: 'offgrid',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-channel',
      label: 'APRS Channel',
      desc: '144.800 MHz in Europe/UK, 144.390 MHz in North America',
      searchTerms: 'aprs channel frequency mhz 144.800 144.390 packet',
      control: { component: LandAprsChannelControl, inline: true, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
      sourceMode: 'offgrid',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-kiss-server',
      label: 'Off Grid KISS TNC',
      desc: 'Optional. Reads APRS off grid from a TNC on your network, e.g. Direwolf (port 8001). Its stations join the SDR’s list. Reconnects if dropped; never transmits',
      searchTerms:
        'kiss tnc tcp direwolf soundmodem modem packet radio host port 8001 off grid offgrid',
      infoLink: {
        href: 'https://en.wikipedia.org/wiki/KISS_(amateur_radio_protocol)',
        label: 'KISS TNC',
      },
      control: { component: LandAprsKissServerControl, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
      sourceMode: 'offgrid',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-is-server',
      label: 'Online Data Source',
      desc: 'APRS-IS server for live APRS data',
      searchTerms: 'aprs-is aprsis internet server url data source rotate aprs2 14580 online',
      infoLink: {
        href: 'https://www.aprs-is.net/',
        label: 'APRS-IS · www.aprs-is.net',
      },
      control: { component: LandAprsIsServerControl, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-callsign',
      label: 'Callsign',
      desc: 'Optional. Your username on the APRS-IS server',
      searchTerms: 'aprs-is callsign login user ssid online',
      control: { component: LandAprsCallsignControl, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-refresh-interval',
      label: 'Refresh Interval',
      desc: 'Seconds between map updates, 5–60',
      searchTerms: 'refresh interval poll update rate seconds aprs-is online map',
      control: {
        component: LandRefreshIntervalControl,
        inline: true,
        emits: ['stage', 'commit'],
      },
      groupLabel: 'APRS',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-range-origin',
      label: 'Range Origin',
      desc: 'The point the range is measured from',
      searchTerms: 'aprs-is centre center origin location sdr host remote sentinel online range',
      control: {
        component: LandAprsRangeOriginControl,
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'APRS',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-range',
      label: 'Range',
      desc: 'How far from the Range Origin, 1–500 km',
      searchTerms: 'aprs-is range radius distance filter km online',
      control: { component: LandAprsRangeControl, inline: true, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-retention',
      label: 'APRS Retention',
      desc: 'Minutes a station stays on the map after it was last heard',
      control: { component: LandAprsRetentionControl, inline: true, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-label-fields',
      label: 'APRS Label Fields',
      desc: '',
      control: { component: AprsLabelFieldsControl, emits: ['stage'], layout: 'half' },
      groupLabel: 'APRS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-repeater-label-fields',
      label: 'Repeater Label Fields',
      desc: 'Fields shown on repeater labels',
      searchTerms: 'repeater label callsign band frequency mode ctcss locator keeper',
      control: { component: RepeaterLabelFieldsControl, emits: ['stage'], layout: 'half' },
      groupLabel: 'REPEATERS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-repeaters-file',
      label: 'Repeater Directory (JSON)',
      desc: 'UK repeaters, refreshed daily from ukrepeater.net. A replacement is kept for 30 days',
      searchTerms: 'repeaters directory json ukrepeater etcc data file',
      control: {
        component: JsonDataControl,
        props: {
          getUrl: '/api/land/repeaters/file',
          postUrl: '/api/land/repeaters/file',
          filename: 'uk_repeaters.json',
        },
        emits: ['stage'],
        layout: 'full',
      },
      groupLabel: 'REPEATERS',
    },
  ])
}
