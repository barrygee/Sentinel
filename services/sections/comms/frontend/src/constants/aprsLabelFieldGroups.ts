import type { LabelFieldRow } from '@sentinel/ui/base/LabelFieldsTable.vue'
import type { AprsLabelField } from '../stores/comms'

/**
 * The APRS label fields, grouped by the entries that carry them: POSITION
 * fields apply to every plotted entry; the rest only to weather stations,
 * objects/items or stations sending telemetry, and show on just those.
 */

/** One field row, keyed by its store field. */
export interface AprsLabelFieldRow extends LabelFieldRow {
  key: AprsLabelField
}

/** One group of rows: the entry type they belong to. */
export interface AprsLabelFieldGroup {
  key: string
  /** The group's heading, shown in the table's header cell. */
  label: string
  rows: AprsLabelFieldRow[]
}

export const APRS_LABEL_FIELD_GROUPS: AprsLabelFieldGroup[] = [
  {
    key: 'position',
    label: 'Position',
    rows: [
      { key: 'time', abbr: 'TIME', label: 'Time' },
      { key: 'callsign', abbr: 'CSS', label: 'Callsign' },
      { key: 'symbol', abbr: 'SYM', label: 'Symbol' },
      { key: 'symbolText', abbr: 'SYMT', label: 'Symbol Text' },
      { key: 'latitude', abbr: 'LAT', label: 'Latitude' },
      { key: 'longitude', abbr: 'LON', label: 'Longitude' },
      { key: 'course', abbr: 'CRS', label: 'Course' },
      { key: 'speed', abbr: 'SPD', label: 'Speed' },
      { key: 'altitude', abbr: 'ALT', label: 'Altitude' },
      { key: 'path', abbr: 'PATH', label: 'Path' },
      { key: 'comment', abbr: 'CMT', label: 'Comment' },
    ],
  },
  {
    key: 'weather',
    label: 'Weather',
    rows: [
      { key: 'weatherTemperature', abbr: 'TEMP', label: 'Temperature' },
      { key: 'weatherHumidity', abbr: 'HUM', label: 'Humidity' },
      { key: 'weatherPressure', abbr: 'PRES', label: 'Pressure' },
      { key: 'weatherWind', abbr: 'WIND', label: 'Wind' },
      { key: 'weatherGust', abbr: 'GUST', label: 'Gust' },
      { key: 'weatherRain', abbr: 'RAIN', label: 'Rain (1 Hour)' },
    ],
  },
  {
    key: 'object',
    label: 'Object / Item',
    rows: [{ key: 'owner', abbr: 'BY', label: 'Placed By' }],
  },
  {
    key: 'telemetry',
    label: 'Telemetry',
    rows: [{ key: 'telemetry', abbr: 'TLM', label: 'Readings' }],
  },
]
