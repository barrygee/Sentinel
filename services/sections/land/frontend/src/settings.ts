import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import AprsLabelFieldsControl from './settings/AprsLabelFieldsControl.vue'
import AprsSdrSourceControl from './settings/AprsSdrSourceControl.vue'
import JsonDataControl from '@sentinel/shell-api/settings/JsonDataControl.vue'
import LandAprsChannelControl from './settings/LandAprsChannelControl.vue'
import LandAprsIsCallsignControl from './settings/LandAprsIsCallsignControl.vue'
import LandAprsIsCentreControl from './settings/LandAprsIsCentreControl.vue'
import LandAprsIsRangeControl from './settings/LandAprsIsRangeControl.vue'
import LandAprsIsServerControl from './settings/LandAprsIsServerControl.vue'
import LandOnlineRefreshIntervalControl from './settings/LandOnlineRefreshIntervalControl.vue'
import LandAprsRetentionControl from './settings/LandAprsRetentionControl.vue'
import RepeaterLabelFieldsControl from './settings/RepeaterLabelFieldsControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'

/**
 * LAND's Settings section (F3): the APRS data source (online APRS-IS or the off-grid SDR and its channel), station/repeater labels, APRS retention and the repeater directory file.
 */
export function registerLandSettings(): void {
  registerSettingsSection({ key: 'land', label: 'LAND', order: 40, domain: true })

  registerSettingItems([
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-source-override',
      label: 'Source Override',
      desc: 'Overrides the app-wide Connectivity Mode for this section. Online, APRS comes from APRS-IS; off grid, from the SDR chosen below',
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
      desc: 'Which SDR radio receives APRS when Land is off grid. Decode runs in the background on it and keeps it on the APRS channel; until one is set, the map\u2019s APRS layer stays off while off grid',
      searchTerms: 'aprs radio receiver direwolf packet land map layer off grid',
      control: { component: AprsSdrSourceControl, emits: ['stage'] },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'offgrid',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-channel',
      label: 'APRS Channel',
      desc: 'Frequency the APRS radio is kept on \u2014 144.800 MHz in Europe/UK, 144.390 MHz in North America. The decoder retunes the radio here if anything moves it off',
      searchTerms: 'aprs channel frequency mhz 144.800 144.390 packet',
      control: { component: LandAprsChannelControl, inline: true, emits: ['stage', 'commit'] },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'offgrid',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-is-server',
      label: 'Online Data Source',
      desc: 'The APRS-IS server (host:port) online APRS is read from. Leave blank for the core rotation, rotate.aprs2.net:14580. Sentinel only listens: it logs in read-only and never sends',
      searchTerms: 'aprs-is aprsis internet server url data source rotate aprs2 14580 online',
      control: { component: LandAprsIsServerControl, emits: ['stage', 'commit'] },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-online-refresh-interval',
      label: 'Online Refresh Interval',
      desc: 'Seconds between the map\u2019s APRS updates while online, 5 to 60. APRS-IS streams continuously, so this makes no extra calls to it',
      searchTerms: 'refresh interval poll update rate seconds aprs-is online map',
      control: {
        component: LandOnlineRefreshIntervalControl,
        inline: true,
        emits: ['stage', 'commit'],
      },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-is-callsign',
      label: 'APRS-IS Callsign',
      desc: 'Optional. The callsign to log in to APRS-IS with \u2014 no passcode is needed, because the login is read-only. Left blank, Sentinel uses a generated read-only name',
      searchTerms: 'aprs-is callsign login user ssid online',
      control: { component: LandAprsIsCallsignControl, emits: ['stage', 'commit'] },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-is-centre',
      label: 'APRS-IS Centre',
      desc: 'Where the online APRS range is measured from: this machine\u2019s location (Settings \u203a App Settings \u203a NAME & LOCATION) or an SDR host\u2019s',
      searchTerms: 'aprs-is centre center origin location sdr host remote sentinel online range',
      control: {
        component: LandAprsIsCentreControl,
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-is-range',
      label: 'APRS-IS Range',
      desc: 'How far from the APRS-IS Centre online APRS reaches, 1\u2013500 km',
      searchTerms: 'aprs-is range radius distance filter km online',
      control: { component: LandAprsIsRangeControl, inline: true, emits: ['stage', 'commit'] },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-label-fields',
      label: 'APRS Label Fields',
      desc: 'Choose which data fields appear on APRS station labels on the map',
      control: { component: AprsLabelFieldsControl, emits: ['stage'], layout: 'half' },
      groupLabel: 'APRS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-retention',
      label: 'APRS Retention',
      desc: 'Minutes a heard APRS station stays on the map after its last signal',
      control: { component: LandAprsRetentionControl, inline: true, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-repeater-label-fields',
      label: 'Repeater Label Fields',
      desc: 'Choose which data fields appear on amateur-radio repeater labels on the map',
      searchTerms: 'repeater label callsign band frequency mode ctcss locator keeper',
      control: { component: RepeaterLabelFieldsControl, emits: ['stage'], layout: 'half' },
      groupLabel: 'REPEATERS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-repeaters-file',
      label: 'Repeater Directory (JSON)',
      desc: 'The UK repeater directory the Land map plots — refreshed daily from ukrepeater.net, with a bundled copy for offline installs. Edit or replace it here; a replacement is kept for 30 days before the daily refresh resumes.',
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
