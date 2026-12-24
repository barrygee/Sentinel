/**
 * Plain formatters turning a station's weather and telemetry reports into the
 * label/value cells the FILTER pane's WEATHER and TELEMETRY grids show. No
 * Vue, no stores: the grids feed them the station they display.
 */
import type { AprsTelemetry, AprsWeather } from '../stores/comms'

/** One label/value cell of a report grid. */
export interface ReportCell {
  label: string
  value: string
}

/** 16-point compass names, north first, for a wind direction in degrees. */
const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
] as const

/** m/s → km/h: wind reads in km/h, the unit the station's own SPEED uses. */
const METRES_PER_SECOND_TO_KMH = 3.6

/** The compass point a wind blows from, e.g. 220° → "SW". */
export function compassPoint(degrees: number): string {
  const normalised = ((degrees % 360) + 360) % 360
  return COMPASS_POINTS[Math.round(normalised / 22.5) % COMPASS_POINTS.length]!
}

/** A wind speed in m/s as whole km/h. */
export function kmh(metresPerSecond: number): string {
  return `${Math.round(metresPerSecond * METRES_PER_SECOND_TO_KMH)} KM/H`
}

/** A millimetre amount to one decimal place. */
export function millimetres(amount: number): string {
  return `${amount.toFixed(1)} MM`
}

/**
 * The cells of a WEATHER grid, in reading order: temperature, humidity,
 * pressure, wind speed and direction, gust, rain, snow and sunlight. A station sends only the
 * sensors it has, so readings it left out are skipped rather than shown blank.
 */
export function weatherCells(weather: AprsWeather): ReportCell[] {
  const cells: Array<ReportCell | null> = [
    weather.temperature === undefined
      ? null
      : { label: 'TEMPERATURE', value: `${weather.temperature.toFixed(1)} °C` },
    weather.humidity === undefined
      ? null
      : { label: 'HUMIDITY', value: `${Math.round(weather.humidity)}%` },
    weather.pressure === undefined
      ? null
      : { label: 'PRESSURE', value: `${weather.pressure.toFixed(1)} HPA` },
    weather.wind_speed === undefined ? null : { label: 'WIND', value: kmh(weather.wind_speed) },
    // Its own cell: with the speed it overflows a third of the narrow pane.
    weather.wind_direction === undefined
      ? null
      : {
          label: 'WIND FROM',
          value: `${compassPoint(weather.wind_direction)} ${Math.round(weather.wind_direction)}°`,
        },
    weather.wind_gust === undefined ? null : { label: 'GUST', value: kmh(weather.wind_gust) },
    weather.rain_1h === undefined
      ? null
      : { label: 'RAIN 1H', value: millimetres(weather.rain_1h) },
    weather.rain_24h === undefined
      ? null
      : { label: 'RAIN 24H', value: millimetres(weather.rain_24h) },
    weather.rain_since_midnight === undefined
      ? null
      : { label: 'RAIN TODAY', value: millimetres(weather.rain_since_midnight) },
    weather.snow === undefined ? null : { label: 'SNOW 24H', value: millimetres(weather.snow) },
    weather.luminosity === undefined
      ? null
      : { label: 'SUNLIGHT', value: `${Math.round(weather.luminosity)} W/M²` },
  ]
  return cells.filter((cell): cell is ReportCell => cell !== null)
}

/**
 * A scaled telemetry value without float noise: at most three decimal places,
 * trailing zeros dropped (12.5, not 12.500; 1034.8, not 1034.8000000001).
 */
export function formatTelemetryValue(value: number): string {
  return String(Number(value.toFixed(3)))
}

/**
 * The cells of a TELEMETRY grid: each analogue channel with its unit, then each
 * digital bit — ON/OFF, or the station's own word for its active state
 * ("OPEN") when it defines one.
 */
export function telemetryCells(telemetry: AprsTelemetry): ReportCell[] {
  const analog = telemetry.analog.map((channel) => ({
    label: channel.name,
    value: channel.unit
      ? `${formatTelemetryValue(channel.value)} ${channel.unit}`
      : formatTelemetryValue(channel.value),
  }))
  const digital = telemetry.digital.map((bit) => ({
    label: bit.name,
    value: bit.active ? (bit.label ?? 'ON') : 'OFF',
  }))
  return [...analog, ...digital]
}
