import { describe, it, expect } from 'vitest'
import { typeLabelValues } from './aprsTypeLabelFields'
import type { AprsLabelFieldMap, AprsStation } from '../../stores/comms'

/**
 * The per-type label badges. What matters: a field shows only when it is
 * switched on AND the entry carries it (no empty slots on a car's label), and
 * the values read the way the FILTER pane's grids write them.
 */

const NONE_ON: AprsLabelFieldMap = {
  time: false,
  callsign: false,
  symbol: false,
  symbolText: false,
  latitude: false,
  longitude: false,
  course: false,
  speed: false,
  altitude: false,
  path: false,
  comment: false,
  weatherTemperature: false,
  weatherHumidity: false,
  weatherPressure: false,
  weatherWind: false,
  weatherGust: false,
  weatherRain: false,
  owner: false,
  telemetry: false,
}

const ALL_TYPE_FIELDS_ON: AprsLabelFieldMap = {
  ...NONE_ON,
  weatherTemperature: true,
  weatherHumidity: true,
  weatherPressure: true,
  weatherWind: true,
  weatherGust: true,
  weatherRain: true,
  owner: true,
  telemetry: true,
}

function entry(overrides: Partial<AprsStation> = {}): AprsStation {
  return {
    callsign: 'M0ABC-9',
    latitude: 51.5,
    longitude: -0.1,
    symbol: '/>',
    comment: null,
    course: null,
    speed: null,
    altitude: null,
    path: null,
    raw: null,
    last_heard_ms: 0,
    kind: 'station',
    owner: null,
    weather: null,
    weather_ms: null,
    telemetry: null,
    telemetry_ms: null,
    routes: [],
    ...overrides,
  }
}

describe('typeLabelValues — weather', () => {
  const fullWeather = {
    temperature: 12.34,
    humidity: 81.6,
    pressure: 1013.25,
    wind_direction: 225,
    wind_speed: 5,
    wind_gust: 10,
    rain_1h: 1.26,
  }

  it('shows each switched-on reading, in the WEATHER grid’s order and units', () => {
    expect(typeLabelValues(entry({ weather: fullWeather }), ALL_TYPE_FIELDS_ON)).toEqual([
      { abbr: 'TEMP', value: '12.3 °C' },
      { abbr: 'HUM', value: '82%' },
      { abbr: 'PRES', value: '1013.3 HPA' },
      { abbr: 'WIND', value: 'SW 18 KM/H' },
      { abbr: 'GUST', value: '36 KM/H' },
      { abbr: 'RAIN', value: '1.3 MM' },
    ])
  })

  it('shows only the readings that are switched on', () => {
    const fields = { ...NONE_ON, weatherHumidity: true, weatherRain: true }
    expect(typeLabelValues(entry({ weather: fullWeather }), fields)).toEqual([
      { abbr: 'HUM', value: '82%' },
      { abbr: 'RAIN', value: '1.3 MM' },
    ])
  })

  it('skips a switched-on reading the station did not send', () => {
    expect(typeLabelValues(entry({ weather: { humidity: 50 } }), ALL_TYPE_FIELDS_ON)).toEqual([
      { abbr: 'HUM', value: '50%' },
    ])
  })

  it('still names the wind direction from a vane with no anemometer, and vice versa', () => {
    const fields = { ...NONE_ON, weatherWind: true }
    expect(typeLabelValues(entry({ weather: { wind_direction: 90 } }), fields)).toEqual([
      { abbr: 'WIND', value: 'E' },
    ])
    expect(typeLabelValues(entry({ weather: { wind_speed: 2.5 } }), fields)).toEqual([
      { abbr: 'WIND', value: '9 KM/H' },
    ])
  })

  it('adds nothing for an entry with no weather report', () => {
    expect(typeLabelValues(entry(), ALL_TYPE_FIELDS_ON)).toEqual([])
  })
})

describe('typeLabelValues — object / item owner', () => {
  it('names who placed an object or item', () => {
    for (const kind of ['object', 'item'] as const) {
      expect(typeLabelValues(entry({ kind, owner: 'G4XYZ' }), ALL_TYPE_FIELDS_ON)).toEqual([
        { abbr: 'BY', value: 'G4XYZ' },
      ])
    }
  })

  it('shows no owner for a station, nor when the field is off or the owner unknown', () => {
    expect(typeLabelValues(entry({ owner: 'G4XYZ' }), ALL_TYPE_FIELDS_ON)).toEqual([])
    expect(typeLabelValues(entry({ kind: 'object', owner: 'G4XYZ' }), NONE_ON)).toEqual([])
    expect(typeLabelValues(entry({ kind: 'object', owner: null }), ALL_TYPE_FIELDS_ON)).toEqual([])
  })
})

describe('typeLabelValues — telemetry', () => {
  function channel(name: string, value: number, unit: string | null = null) {
    return { name, value, unit }
  }
  function telemetry(analog: ReturnType<typeof channel>[]) {
    return { sequence: '001', title: null, analog, digital: [] }
  }

  it('shows up to three analogue readings with their units', () => {
    const station = entry({
      telemetry: telemetry([
        channel('Battery', 12.5, 'V'),
        channel('Temp', 21.0000001, 'C'),
        channel('Count', 7),
      ]),
    })
    expect(typeLabelValues(station, ALL_TYPE_FIELDS_ON)).toEqual([
      { abbr: 'TLM', value: '12.5 V · 21 C · 7' },
    ])
  })

  it('counts the channels beyond three rather than crowding the label', () => {
    const station = entry({
      telemetry: telemetry([1, 2, 3, 4, 5].map((index) => channel(`A${index}`, index))),
    })
    expect(typeLabelValues(station, ALL_TYPE_FIELDS_ON)).toEqual([
      { abbr: 'TLM', value: '1 · 2 · 3 +2' },
    ])
  })

  it('adds nothing for a report with no analogue channels, or when switched off', () => {
    expect(typeLabelValues(entry({ telemetry: telemetry([]) }), ALL_TYPE_FIELDS_ON)).toEqual([])
    const withReadings = entry({ telemetry: telemetry([channel('Battery', 12, 'V')]) })
    expect(typeLabelValues(withReadings, NONE_ON)).toEqual([])
  })
})

describe('typeLabelValues — combined', () => {
  it('lists weather, then owner, then telemetry for an entry carrying all three', () => {
    const station = entry({
      kind: 'item',
      owner: 'G4XYZ',
      weather: { temperature: 5 },
      telemetry: {
        sequence: null,
        title: null,
        analog: [{ name: 'V', value: 13, unit: 'V' }],
        digital: [],
      },
    })
    expect(typeLabelValues(station, ALL_TYPE_FIELDS_ON).map((value) => value.abbr)).toEqual([
      'TEMP',
      'BY',
      'TLM',
    ])
  })
})
