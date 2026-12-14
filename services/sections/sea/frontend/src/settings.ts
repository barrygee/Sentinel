import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import OnlineSourceControl from '@sentinel/shell-api/settings/OnlineSourceControl.vue'
import SeaAisKeyControl from './settings/SeaAisKeyControl.vue'
import SeaAisSdrSourceControl from './settings/SeaAisSdrSourceControl.vue'
import SeaCoverageAreaControl from './settings/SeaCoverageAreaControl.vue'
import SeaLabelFieldsControl from './settings/SeaLabelFieldsControl.vue'
import SeaMapLayersControl from './settings/SeaMapLayersControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'

/**
 * SEA's Settings section (F3): AIS sources (Open Waters or an SDR), the Open Waters token and coverage area, map layers and vessel labels.
 * Each AIS source setting shows only in the mode it belongs to (`sourceMode`).
 */
export function registerSeaSettings(): void {
  registerSettingsSection({ key: 'sea', label: 'SEA', order: 30, domain: true })

  registerSettingItems([
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-source-override',
      label: 'Source Override',
      desc: 'Overrides the app-wide Connectivity Mode for this section',
      control: {
        component: SourceOverrideControl,
        inline: true,
        props: { ns: 'sea' },
        emits: ['stage'],
      },
      groupLabel: 'DATA SOURCES',
    },
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-ais-sdr-source',
      label: 'Off Grid AIS SDR',
      desc: 'Which SDR radio receives AIS when the Sea map is off grid',
      searchTerms: 'ais sdr radio receiver off grid aivdm',
      control: { component: SeaAisSdrSourceControl, emits: ['stage'] },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'offgrid',
    },
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-online-source',
      label: 'Data Source',
      desc: 'Open Waters WebSocket URL for live vessel positions',
      searchTerms: 'ais openwaters open waters vessels ships websocket',
      control: {
        component: OnlineSourceControl,
        props: { ns: 'sea', defaultUrl: 'wss://ais.openwaters.io/v1/stream' },
        emits: ['stage', 'commit'],
      },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-ais-key',
      label: 'Open Waters Token (optional)',
      desc: '',
      searchTerms: 'ais openwaters open waters api key secret token vessels ships',
      control: {
        component: SeaAisKeyControl,
        emits: ['stage', 'commit'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-coverage-area',
      label: 'Coverage Area',
      desc: 'The area Open Waters sends vessels for: a box round your location sized to your tier, or a box of your own.',
      searchTerms: 'ais bounding box bbox region area subscription location openwaters',
      control: {
        component: SeaCoverageAreaControl,
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'DATA SOURCES',
      sourceMode: 'online',
    },
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-map-layers',
      label: 'Map Layers',
      desc: 'Which overlays the Sea map draws. Changes show on the map at once; APPLY CHANGES saves them as the defaults for every device.',
      searchTerms: 'vessel labels range rings ferry routes ports harbours vhf overlays',
      control: {
        component: SeaMapLayersControl,
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'MAP',
    },
    {
      section: 'sea',
      sectionLabel: 'SEA',
      id: 'sea-label-fields',
      label: 'Vessel Label Fields',
      desc: 'Which details each vessel shows on its map label',
      searchTerms: 'vessel label name type mmsi destination speed course',
      control: { component: SeaLabelFieldsControl, emits: ['stage'], layout: 'half' },
      groupLabel: 'LABELS',
    },
  ])
}
