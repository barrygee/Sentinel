import { describe, it, expect } from 'vitest'
import {
  APRS_CATEGORIES,
  aprsCategoryOf,
  aprsCategoryOfTab,
  isAprsCategory,
  matchesAprsCategory,
} from './aprsCategory'
import type { AprsStation } from '../stores/comms'

/**
 * Each plotted entry has exactly one APRS type, so the rail's buttons split
 * the map with no entry in two places and none in none.
 */

function entry(overrides: Partial<AprsStation> = {}): AprsStation {
  return {
    callsign: 'M0ABC',
    latitude: 0,
    longitude: 0,
    symbol: null,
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

const TELEMETRY = { sequence: null, title: null, analog: [], digital: [] }

describe('aprsCategoryOf', () => {
  it('calls a plain position report a station', () => {
    expect(aprsCategoryOf(entry())).toBe('station')
  })

  it('calls a station sending weather a weather station, even with telemetry too', () => {
    expect(aprsCategoryOf(entry({ weather: { temperature: 3 } }))).toBe('weather')
    expect(aprsCategoryOf(entry({ weather: { temperature: 3 }, telemetry: TELEMETRY }))).toBe(
      'weather',
    )
  })

  it.each(['/_', '\\_', 'L_'])(
    'calls a station showing the weather symbol %s a weather station before it reports',
    (symbol) => {
      expect(aprsCategoryOf(entry({ symbol, telemetry: TELEMETRY }))).toBe('weather')
    },
  )

  it.each(['/>', '_/', '_', null])('does not read %s as the weather symbol', (symbol) => {
    expect(aprsCategoryOf(entry({ symbol }))).toBe('station')
  })

  it('calls a station sending only telemetry a telemetry station', () => {
    expect(aprsCategoryOf(entry({ telemetry: TELEMETRY }))).toBe('telemetry')
  })

  it('calls any object or item an object, whatever it reports', () => {
    expect(aprsCategoryOf(entry({ kind: 'object', weather: { humidity: 50 } }))).toBe('object')
    expect(aprsCategoryOf(entry({ kind: 'item' }))).toBe('object')
  })
})

describe('matchesAprsCategory', () => {
  const entries = [
    entry(),
    entry({ weather: { temperature: 1 } }),
    entry({ telemetry: TELEMETRY }),
    entry({ kind: 'object' }),
  ]

  it('shows everything under ALL', () => {
    expect(entries.every((each) => matchesAprsCategory(each, 'all'))).toBe(true)
  })

  it('puts every entry under exactly one type', () => {
    for (const each of entries) {
      const types = APRS_CATEGORIES.filter(
        (category) => category !== 'all' && matchesAprsCategory(each, category),
      )
      expect(types).toHaveLength(1)
    }
  })
})

describe('isAprsCategory / aprsCategoryOfTab', () => {
  it('knows exactly the rail types', () => {
    for (const category of APRS_CATEGORIES) expect(isAprsCategory(category)).toBe(true)
    expect(isAprsCategory('message')).toBe(false)
    expect(isAprsCategory(null)).toBe(false)
  })

  it('reads the type from an aprs:<type> button id, and null for anything else', () => {
    expect(aprsCategoryOfTab('aprs:weather')).toBe('weather')
    expect(aprsCategoryOfTab('aprs:all')).toBe('all')
    expect(aprsCategoryOfTab('aprs:moon')).toBeNull()
    expect(aprsCategoryOfTab('aprs')).toBeNull()
    expect(aprsCategoryOfTab('repeaters')).toBeNull()
  })
})
