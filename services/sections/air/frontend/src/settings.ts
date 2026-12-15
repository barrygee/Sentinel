import {
  registerSettingItems,
  registerSettingsSection,
} from '@sentinel/shell-api/shell/settingsRegistry'
import AdsbSdrSourceControl from './settings/AdsbSdrSourceControl.vue'
import AdsbTagFieldsControl from './settings/AdsbTagFieldsControl.vue'
import AircraftIconStyleControl from './settings/AircraftIconStyleControl.vue'
import MapLayersControl from './settings/MapLayersControl.vue'
import OverheadAlertsControl from './settings/OverheadAlertsControl.vue'
import SourceOverrideControl from '@sentinel/shell-api/settings/SourceOverrideControl.vue'
import SquawkWatchIntervalControl from './settings/SquawkWatchIntervalControl.vue'

/**
 * AIR's Settings section (F3): data sources, map layers, aircraft icons and labels, and overhead alerts.
 * AIR has no online source, so its off-grid data source settings show in every connectivity mode.
 */
export function registerAirSettings(): void {
  registerSettingsSection({ key: 'air', label: 'AIR', order: 10, domain: true })

  registerSettingItems([
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'air-source-override',
      label: 'Source Override',
      desc: 'Overrides the app-wide Connectivity Mode for this section',
      control: {
        component: SourceOverrideControl,
        inline: true,
        props: { ns: 'air' },
        emits: ['stage'],
      },
      groupLabel: 'DATA SOURCES',
    },
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'air-offgrid-sdr-source',
      label: 'Off Grid ADS-B SDR',
      desc: 'Which SDR Manager device receives ADS-B. Held and tuned to 1090 MHz while AIR is open off grid',
      control: { component: AdsbSdrSourceControl, emits: ['stage'] },
    },
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'air-offgrid-squawk-watch-interval',
      label: 'Off Grid Squawk Checks',
      desc: 'Seconds between background checks of the Off Grid ADS-B SDR for emergency squawks while no AIR map is open',
      searchTerms: 'squawk emergency 7700 7600 7500 alerts background check interval off grid',
      control: {
        component: SquawkWatchIntervalControl,
        inline: true,
        emits: ['stage', 'commit'],
      },
    },
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'map-layers',
      label: 'Map Layers',
      desc: 'Which overlays the maps draw. The rails keep the few worth flipping mid-task; toggling one there updates it here.',
      searchTerms:
        'range rings a2a refuelling refueling awacs ground vehicles towers terrain contours contour lines elevation airports military bases overlays',
      control: {
        component: MapLayersControl,
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'MAP',
    },
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'air-aircraft-icon-style',
      label: 'Aircraft Icons',
      desc: '',
      // Keeps the setting findable by the words a description would have carried.
      searchTerms:
        'silhouette icon shape aircraft type plane symbol arrow labels hover selected adsbexchange flightradar',
      control: { component: AircraftIconStyleControl, inline: true, emits: ['stage'] },
      groupLabel: 'MAP',
    },
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'air-tag-fields',
      label: 'Aircraft Label Fields',
      desc: '',
      // Keeps the setting findable by the words the removed description and the
      // old label ("Label Data Points") carried.
      searchTerms: 'data points fields aircraft labels civil military',
      control: { component: AdsbTagFieldsControl, emits: ['stage'], layout: 'half' },
      groupLabel: 'LABELS',
    },
    {
      section: 'air',
      sectionLabel: 'AIR',
      id: 'air-overhead-alerts',
      label: 'Overhead Aircraft Alerts',
      desc: 'Notify when aircraft are overhead, per location',
      searchTerms: 'overhead alerts civil military radius sentry location zone',
      control: {
        component: OverheadAlertsControl,
        emits: ['stage'],
        layout: 'half',
        naturalHeight: true,
      },
      groupLabel: 'ALERTS',
    },
  ])
}
