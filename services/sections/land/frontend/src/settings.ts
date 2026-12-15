import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import AprsLabelFieldsControl from './settings/AprsLabelFieldsControl.vue'
import AprsSdrSourceControl from './settings/AprsSdrSourceControl.vue'
import JsonDataControl from '@sentinel/shell-api/settings/JsonDataControl.vue'
import LandAprsChannelControl from './settings/LandAprsChannelControl.vue'
import LandAprsKissServerControl from './settings/LandAprsKissServerControl.vue'
import LandAprsRetentionControl from './settings/LandAprsRetentionControl.vue'
import LandRepeatersUpdateControl from './settings/LandRepeatersUpdateControl.vue'
import RepeaterLabelFieldsControl from './settings/RepeaterLabelFieldsControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'

/**
 * LAND's Settings section (F3): the section-wide Source Override under DATA SOURCES; then
 * APRS, which holds its own data sources (the SDR and its channel, or a KISS TNC) beside its
 * labels and retention, so later feature-specific sources sit in their own groups; then repeater
 * labels, the one-off repeater list download and the repeater directory file. LAND has no online source, so its settings show in
 * every connectivity mode.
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
      searchTerms: 'aprs connectivity online off grid offgrid source mode',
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
      desc: 'The SDR that receives APRS',
      searchTerms: 'aprs radio receiver direwolf packet land map layer off grid',
      control: { component: AprsSdrSourceControl, emits: ['stage'] },
      groupLabel: 'APRS',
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
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-aprs-kiss-server',
      label: 'Off Grid KISS TNC',
      desc: 'Optional. Reads APRS from a TNC on your network, e.g. Direwolf (port 8001). Its stations join the SDR’s list. Reconnects if dropped; never transmits',
      searchTerms:
        'kiss tnc tcp direwolf soundmodem modem packet radio host port 8001 off grid offgrid',
      infoLink: {
        href: 'https://en.wikipedia.org/wiki/KISS_(amateur_radio_protocol)',
        label: 'KISS TNC',
      },
      control: { component: LandAprsKissServerControl, emits: ['stage', 'commit'] },
      groupLabel: 'APRS',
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
      id: 'land-repeaters-update',
      label: 'Update Repeater List',
      desc: 'Downloads the UK list from ukrepeater.net once, when you press the button. Needs internet. Replaces the list below, including your own changes',
      searchTerms: 'repeaters update now refresh download ukrepeater etcc internet',
      control: { component: LandRepeatersUpdateControl },
      groupLabel: 'REPEATERS',
    },
    {
      section: 'land',
      sectionLabel: 'LAND',
      id: 'land-repeaters-file',
      label: 'Repeater Directory (JSON)',
      desc: 'UK repeaters, from the list built into Sentinel until you update or edit it. Your list is kept until you replace it',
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
