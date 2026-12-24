import { describe, it, expect } from 'vitest'
import { compassPoint, formatTelemetryValue, telemetryCells, weatherCells } from './aprsReportCells'

describe('compassPoint', () => {
  it.each([
    [0, 'N'],
    [22.5, 'NNE'],
    [90, 'E'],
    [220, 'SW'],
    [348.75, 'N'], // rounds up past NNW back to north
    [360, 'N'],
    [-90, 'W'], // negative bearings wrap
    [450, 'E'], // and so do bearings past a full turn
  ])('%d° reads %s', (degrees, point) => {
    expect(compassPoint(degrees)).toBe(point)
  })
})

describe('weatherCells', () => {
  it('formats every reading in reading order', () => {
    const cells = weatherCells({
      temperature: 12.34,
      humidity: 80.6,
      pressure: 1013.25,
      wind_speed: 10,
      wind_direction: 220.4,
      wind_gust: 15,
      rain_1h: 1.25,
      rain_24h: 4,
      rain_since_midnight: 2.04,
      snow: 0,
      luminosity: 512.6,
    })
    expect(cells).toEqual([
      { label: 'TEMPERATURE', value: '12.3 °C' },
      { label: 'HUMIDITY', value: '81%' },
      { label: 'PRESSURE', value: '1013.3 HPA' },
      { label: 'WIND', value: '36 KM/H' }, // 10 m/s
      { label: 'WIND FROM', value: 'SW 220°' },
      { label: 'GUST', value: '54 KM/H' },
      { label: 'RAIN 1H', value: '1.3 MM' },
      { label: 'RAIN 24H', value: '4.0 MM' },
      { label: 'RAIN TODAY', value: '2.0 MM' },
      { label: 'SNOW 24H', value: '0.0 MM' },
      { label: 'SUNLIGHT', value: '513 W/M²' },
    ])
  })

  it('skips the readings a station did not send, keeping zero readings', () => {
    expect(weatherCells({ temperature: 0, wind_direction: 0 })).toEqual([
      { label: 'TEMPERATURE', value: '0.0 °C' },
      { label: 'WIND FROM', value: 'N 0°' },
    ])
  })

  it('is empty for an empty report', () => {
    expect(weatherCells({})).toEqual([])
  })
})

describe('formatTelemetryValue', () => {
  it.each([
    [12.5, '12.5'],
    [12, '12'],
    [1034.8000000001, '1034.8'],
    [0.12345, '0.123'],
    [-3.5, '-3.5'],
  ])('%d reads %s', (value, text) => {
    expect(formatTelemetryValue(value)).toBe(text)
  })
})

describe('telemetryCells', () => {
  it('lists analogue channels with units, then digital bits', () => {
    const cells = telemetryCells({
      sequence: '5',
      title: null,
      analog: [
        { name: 'Battery', value: 12.5, unit: 'V' },
        { name: 'A2', value: 7, unit: null },
      ],
      digital: [
        { name: 'Door', active: true, label: 'OPEN' },
        { name: 'B2', active: true, label: null },
        { name: 'B3', active: false, label: 'OPEN' },
      ],
    })
    expect(cells).toEqual([
      { label: 'Battery', value: '12.5 V' },
      { label: 'A2', value: '7' },
      { label: 'Door', value: 'OPEN' },
      { label: 'B2', value: 'ON' },
      { label: 'B3', value: 'OFF' },
    ])
  })

  it('is empty when the report carried no channels', () => {
    expect(telemetryCells({ sequence: null, title: null, analog: [], digital: [] })).toEqual([])
  })
})
