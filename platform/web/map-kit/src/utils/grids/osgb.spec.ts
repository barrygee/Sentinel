import { describe, expect, it } from 'vitest'
import {
  bngReferenceForPosition,
  bngSquareLetters,
  formatBngReference,
  isInBritishSquare,
  projectOsgb36,
  projectToBng,
  unprojectFromBng,
} from './osgb'

const degrees = (whole: number, minutes: number, seconds: number) =>
  whole + minutes / 60 + seconds / 3600

/** Eastings and northings from PROJ 9: OS's Helmert transform, then `+proj=tmerc`. Metres. */
const PROJ_POSITIONS = [
  {
    place: 'Big Ben',
    longitude: -0.1246,
    latitude: 51.5007,
    easting: 530269.9,
    northing: 179640.72,
  },
  {
    place: 'Edinburgh Castle',
    longitude: -3.2009,
    latitude: 55.9486,
    easting: 325101.39,
    northing: 673491.73,
  },
  {
    place: 'Land’s End',
    longitude: -5.7143,
    latitude: 50.0663,
    easting: 134294.23,
    northing: 25075.66,
  },
  {
    place: 'Muckle Flugga',
    longitude: -0.8853,
    latitude: 60.8553,
    easting: 460663.86,
    northing: 1219681.99,
  },
  { place: 'St Kilda', longitude: -8.576, latitude: 57.812, easting: 9722.49, northing: 899260.79 },
]

describe('the projection', () => {
  it('matches the worked example in OS’s guide to a millimetre', () => {
    const { easting, northing } = projectOsgb36(degrees(1, 43, 4.5177), degrees(52, 39, 27.2531))
    expect(easting).toBeCloseTo(651409.903, 3)
    expect(northing).toBeCloseTo(313177.27, 3)
  })

  it.each(PROJ_POSITIONS)(
    'puts $place where PROJ does, and brings it back',
    ({ longitude, latitude, easting, northing }) => {
      const point = projectToBng(longitude, latitude)
      expect(Math.abs(point.easting - easting)).toBeLessThan(0.01)
      expect(Math.abs(point.northing - northing)).toBeLessThan(0.01)
      const [longitudeBack, latitudeBack] = unprojectFromBng(point.easting, point.northing)
      // 1e-7° is about a centimetre.
      expect(Math.abs(longitudeBack - longitude)).toBeLessThan(1e-7)
      expect(Math.abs(latitudeBack - latitude)).toBeLessThan(1e-7)
    },
  )
})

describe('square letters', () => {
  it.each([
    ['SV', 0, 0],
    ['TV', 5, 0],
    ['TQ', 5, 1],
    ['SK', 4, 3],
    ['NN', 2, 7],
    ['OV', 5, 5],
    ['HP', 4, 12],
  ])('%s is column %i, row %i', (letters, column, row) => {
    expect(bngSquareLetters((column + 0.5) * 100000, (row + 0.5) * 100000)).toBe(letters)
  })

  it('leaves out the squares with none of Great Britain in them', () => {
    const covered = (column: number, row: number) =>
      isInBritishSquare((column + 0.5) * 100000, (row + 0.5) * 100000)
    expect(covered(0, 0)).toBe(true)
    expect(covered(6, 0)).toBe(false)
    expect(covered(1, 3)).toBe(false)
    expect(covered(4, 13)).toBe(false)
    expect(covered(4, -1)).toBe(false)
  })
})

describe('references', () => {
  it('is written to the digits asked for', () => {
    expect(formatBngReference(530269.9, 179640.7, 0)).toBe('TQ')
    expect(formatBngReference(530269.9, 179640.7, 1)).toBe('TQ 3 7')
    expect(formatBngReference(530269.9, 179640.7, 5)).toBe('TQ 30269 79640')
  })

  it.each([
    ['Big Ben', -0.1246, 51.5007, 'TQ 3026 7964'],
    ['Edinburgh Castle', -3.2009, 55.9486, 'NT 2510 7349'],
    ['St Kilda', -8.576, 57.812, 'NF 0972 9926'],
    ['Big Ben, a turn of the world away', 359.8754, 51.5007, 'TQ 3026 7964'],
  ])('%s', (_place, longitude, latitude, reference) => {
    expect(bngReferenceForPosition(longitude, latitude)).toBe(reference)
  })

  it.each([
    ['Dublin', -6.26, 53.35],
    ['Paris', 2.35, 48.86],
    ['Washington', -77.0353, 38.8895],
  ])('there is none for %s', (_place, longitude, latitude) => {
    expect(bngReferenceForPosition(longitude, latitude)).toBeNull()
  })
})
