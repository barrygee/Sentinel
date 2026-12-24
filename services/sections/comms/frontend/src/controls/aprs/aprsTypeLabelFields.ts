/**
 * The map-label values for the fields only some APRS entry types carry —
 * a weather station's readings, who placed an object or item, a station's
 * telemetry — each switched on in Settings › COMMS › APRS label fields. No Vue,
 * no DOM: the marker builder turns these into badges.
 */
import type { AprsLabelFieldMap, AprsStation } from '../../stores/comms'
import { compassPoint, formatTelemetryValue, kmh, millimetres } from '../../filter/aprsReportCells'

/** One badge for a label: its short code and the value beside it. */
export interface TypeLabelValue {
  abbr: string
  value: string
}

/** How many telemetry channels a label shows before the rest are summarised. */
const TELEMETRY_CHANNELS_ON_LABEL = 3

/** A weather station's readings, in the order the WEATHER grid lists them. */
function weatherValues(station: AprsStation, fields: AprsLabelFieldMap): TypeLabelValue[] {
  const weather = station.weather
  if (!weather) return []
  const values: Array<TypeLabelValue | null> = [
    fields.weatherTemperature && weather.temperature !== undefined
      ? { abbr: 'TEMP', value: `${weather.temperature.toFixed(1)} °C` }
      : null,
    fields.weatherHumidity && weather.humidity !== undefined
      ? { abbr: 'HUM', value: `${Math.round(weather.humidity)}%` }
      : null,
    fields.weatherPressure && weather.pressure !== undefined
      ? { abbr: 'PRES', value: `${weather.pressure.toFixed(1)} HPA` }
      : null,
    // Direction leads, as a forecast reads ("SW 20 KM/H"); a station with a
    // vane but no anemometer still says where the wind is from.
    fields.weatherWind && (weather.wind_speed !== undefined || weather.wind_direction !== undefined)
      ? {
          abbr: 'WIND',
          value: [
            weather.wind_direction === undefined ? null : compassPoint(weather.wind_direction),
            weather.wind_speed === undefined ? null : kmh(weather.wind_speed),
          ]
            .filter((part) => part !== null)
            .join(' '),
        }
      : null,
    fields.weatherGust && weather.wind_gust !== undefined
      ? { abbr: 'GUST', value: kmh(weather.wind_gust) }
      : null,
    fields.weatherRain && weather.rain_1h !== undefined
      ? { abbr: 'RAIN', value: millimetres(weather.rain_1h) }
      : null,
  ]
  return values.filter((value) => value !== null)
}

/**
 * The first few analogue channels as `value unit`, with a count of the rest —
 * a label is a glance, the FILTER pane's TELEMETRY grid has the full report.
 */
function telemetryValue(station: AprsStation): string | null {
  const analog = station.telemetry?.analog ?? []
  if (analog.length === 0) return null
  const shown = analog.slice(0, TELEMETRY_CHANNELS_ON_LABEL).map((channel) => {
    const reading = formatTelemetryValue(channel.value)
    return channel.unit ? `${reading} ${channel.unit}` : reading
  })
  const hidden = analog.length - shown.length
  return hidden > 0 ? `${shown.join(' · ')} +${hidden}` : shown.join(' · ')
}

/**
 * The per-type badges an entry's label shows: only fields that are switched on
 * and that this entry actually carries, so a car's label never grows empty
 * weather slots.
 */
export function typeLabelValues(station: AprsStation, fields: AprsLabelFieldMap): TypeLabelValue[] {
  const values = weatherValues(station, fields)
  if (fields.owner && station.kind !== 'station' && station.owner) {
    values.push({ abbr: 'BY', value: station.owner })
  }
  const telemetry = fields.telemetry ? telemetryValue(station) : null
  if (telemetry !== null) values.push({ abbr: 'TLM', value: telemetry })
  return values
}
