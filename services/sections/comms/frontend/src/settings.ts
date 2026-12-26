import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import AprsLabelFieldsControl from './settings/AprsLabelFieldsControl.vue'
import AprsSdrSourceControl from './settings/AprsSdrSourceControl.vue'
import JsonDataControl from '@sentinel/shell-api/settings/JsonDataControl.vue'
import CommsAprsChannelControl from './settings/CommsAprsChannelControl.vue'
import CommsAprsKissServerControl from './settings/CommsAprsKissServerControl.vue'
import CommsAprsRetentionControl from './settings/CommsAprsRetentionControl.vue'
import CommsMeshBrokersControl from './settings/CommsMeshBrokersControl.vue'
import CommsMeshCompanionControl from './settings/CommsMeshCompanionControl.vue'
import CommsMeshRadioLocationsControl from './settings/CommsMeshRadioLocationsControl.vue'
import CommsMeshRetentionControl from './settings/CommsMeshRetentionControl.vue'
import CommsMeshSendingControl from './settings/CommsMeshSendingControl.vue'
import CommsMeshTrafficControl from './settings/CommsMeshTrafficControl.vue'
import CommsRepeatersUpdateControl from './settings/CommsRepeatersUpdateControl.vue'
import MeshLabelFieldsControl from './settings/MeshLabelFieldsControl.vue'
import RepeaterLabelFieldsControl from './settings/RepeaterLabelFieldsControl.vue'

/**
 * COMMS's Settings section (F3), a page for each of its layers in the FILTER rail's order.
 * MESH has a box each for the companion radio, transmitting and the MQTT brokers, then one for
 * what is shown and kept. APRS holds its own data sources (the SDR and its channel, or a KISS
 * TNC) beside its labels and retention. REPEATERS has its labels, the one-off list download and
 * the directory file.
 */
export function registerCommsSettings(): void {
  registerSettingsSection({ key: 'comms', label: 'COMMS', order: 40, domain: true })

  registerSettingItems([
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-companion',
      label: 'Companion Radio',
      desc: 'Your own MeshCore radio, over Bluetooth, USB or your network. Sentinel shows what it hears, and sends only the messages you write',
      searchTerms:
        'mesh meshcore companion radio bluetooth ble usb serial heltec lora pin pair t096 node',
      control: { component: CommsMeshCompanionControl, emits: ['stage'], layout: 'full' },
      page: 'MESH',
      // Its box is headed with the same words.
      hideLabel: true,
      groupLabel: 'COMPANION RADIO',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-radio-locations',
      label: 'Radio Locations',
      desc: 'Where each of your mesh radios is, in degrees (south and west are negative). The radio keeps its own, so it can be changed only while that radio is connected',
      searchTerms:
        'mesh meshcore radio location position latitude longitude coordinates companion place map gps',
      control: { component: CommsMeshRadioLocationsControl, layout: 'full' },
      page: 'MESH',
      groupLabel: 'COMPANION RADIO',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-sending',
      label: 'Transmit',
      desc: 'Transmit messages from COMMS › MESH through your companion radio. Off until you set a username and password. Each browser then signs in once',
      searchTerms:
        'mesh meshcore send message transmit sending reply login password chat channel direct companion',
      control: { component: CommsMeshSendingControl, layout: 'full' },
      page: 'MESH',
      // Its box is headed with the same words.
      hideLabel: true,
      groupLabel: 'TRANSMIT',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-brokers',
      label: 'MQTT Brokers',
      desc: 'Brokers that MeshCore observers send their packets to, on your network or the internet. Sentinel only listens and never publishes',
      searchTerms: 'mesh meshcore mqtt broker observer lora packets letsmesh mosquitto tls wss',
      control: { component: CommsMeshBrokersControl, emits: ['stage'], layout: 'full' },
      page: 'MESH',
      // Its box is headed with the same words.
      hideLabel: true,
      groupLabel: 'MQTT BROKERS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-traffic',
      label: 'Mesh Traffic Shown',
      desc: 'Live only: packets and links heard since you opened Sentinel. Retained: what was heard before, too. Everything is recorded either way',
      searchTerms: 'mesh meshcore live retained history traffic packets links show',
      control: { component: CommsMeshTrafficControl, emits: ['stage'] },
      page: 'MESH',
      groupLabel: 'MAP & HISTORY',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-retention',
      label: 'Mesh History',
      desc: 'Minutes to keep packets, links and messages, from 1 to 10080 (a week)',
      searchTerms: 'mesh meshcore history retention keep packets links messages minutes hours',
      control: { component: CommsMeshRetentionControl, inline: true, emits: ['stage', 'commit'] },
      page: 'MESH',
      groupLabel: 'MAP & HISTORY',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-mesh-label-fields',
      label: 'Mesh Label Fields',
      desc: 'Fields shown on the labels of mesh nodes',
      searchTerms: 'mesh meshcore node label symbol name role last heard key position map',
      control: { component: MeshLabelFieldsControl, emits: ['stage'], layout: 'half' },
      page: 'MESH',
      groupLabel: 'MAP & HISTORY',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-aprs-sdr-source',
      label: 'APRS SDR',
      desc: 'The SDR that receives APRS',
      searchTerms: 'aprs radio receiver direwolf packet comms map layer off grid',
      control: { component: AprsSdrSourceControl, emits: ['stage'] },
      page: 'APRS',
      groupLabel: 'APRS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-aprs-channel',
      label: 'APRS Channel',
      desc: '144.800 MHz in Europe/UK, 144.390 MHz in North America',
      searchTerms: 'aprs channel frequency mhz 144.800 144.390 packet',
      control: { component: CommsAprsChannelControl, inline: true, emits: ['stage', 'commit'] },
      page: 'APRS',
      groupLabel: 'APRS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-aprs-kiss-server',
      label: 'KISS TNC',
      desc: 'Optional. Reads APRS from a TNC on your network, e.g. Direwolf (port 8001). Its stations join the SDR’s list. Reconnects if dropped; never transmits',
      searchTerms:
        'kiss tnc tcp direwolf soundmodem modem packet radio host port 8001 off grid offgrid',
      infoLink: {
        href: 'https://en.wikipedia.org/wiki/KISS_(amateur_radio_protocol)',
        label: 'KISS TNC',
      },
      control: { component: CommsAprsKissServerControl, emits: ['stage', 'commit'] },
      page: 'APRS',
      groupLabel: 'APRS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-aprs-retention',
      label: 'APRS Retention',
      desc: 'Minutes a station stays on the map after it was last heard',
      control: { component: CommsAprsRetentionControl, inline: true, emits: ['stage', 'commit'] },
      page: 'APRS',
      groupLabel: 'APRS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-aprs-label-fields',
      label: 'APRS Label Fields',
      desc: '',
      control: { component: AprsLabelFieldsControl, emits: ['stage'], layout: 'half' },
      page: 'APRS',
      groupLabel: 'APRS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-repeater-label-fields',
      label: 'Repeater Label Fields',
      desc: 'Fields shown on repeater labels',
      searchTerms: 'repeater label callsign band frequency mode ctcss locator keeper',
      control: { component: RepeaterLabelFieldsControl, emits: ['stage'], layout: 'half' },
      page: 'REPEATERS',
      groupLabel: 'REPEATERS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-repeaters-update',
      label: 'Update Repeater List',
      desc: 'Downloads the UK list from ukrepeater.net once, when you press the button. Needs internet. Replaces the list below, including your own changes',
      searchTerms: 'repeaters update now refresh download ukrepeater etcc internet',
      control: { component: CommsRepeatersUpdateControl },
      page: 'REPEATERS',
      groupLabel: 'REPEATERS',
    },
    {
      section: 'comms',
      sectionLabel: 'COMMS',
      id: 'comms-repeaters-file',
      label: 'Repeater Directory (JSON)',
      desc: 'UK repeaters, from the list built into Sentinel until you update or edit it. Your list is kept until you replace it',
      searchTerms: 'repeaters directory json ukrepeater etcc data file',
      control: {
        component: JsonDataControl,
        props: {
          getUrl: '/api/comms/repeaters/file',
          postUrl: '/api/comms/repeaters/file',
          filename: 'uk_repeaters.json',
        },
        emits: ['stage'],
        layout: 'full',
      },
      page: 'REPEATERS',
      groupLabel: 'REPEATERS',
    },
  ])
}
