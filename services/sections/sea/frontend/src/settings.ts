import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import SeaAisSdrSourceControl from './settings/SeaAisSdrSourceControl.vue'
import SeaLabelFieldsControl from './settings/SeaLabelFieldsControl.vue'
import SeaMapLayersControl from './settings/SeaMapLayersControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'

/**
 * SEA's Settings section (F3): the AIS receiver, map layers and vessel labels.
 * SEA has no online source, so its receiver setting shows in every connectivity mode.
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
      desc: 'Which SDR radio receives AIS for the Sea map',
      searchTerms: 'ais sdr radio receiver off grid aivdm',
      control: { component: SeaAisSdrSourceControl, emits: ['stage'] },
      groupLabel: 'DATA SOURCES',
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
