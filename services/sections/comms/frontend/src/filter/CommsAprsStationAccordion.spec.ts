import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import CommsAprsStationAccordion from './CommsAprsStationAccordion.vue'
import CommsStationRawFrame from './CommsStationRawFrame.vue'
import { cellValue, gridTitles } from '../testing/dataCells'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import CommsAprsStationMessages from './CommsAprsStationMessages.vue'
import {
  APRS_FIXTURE_HEARD_MS,
  aprsMessageFixture,
  aprsRouteFixture,
  aprsStationFixture,
} from '../testing/aprsFixtures'
import type { AprsTelemetry } from '../stores/comms'

const HEARD_MS = APRS_FIXTURE_HEARD_MS
const station = aprsStationFixture

describe('CommsAprsStationAccordion', () => {
  it('lays the beacon out in STATION, POSITION, MOVEMENT and PACKET grids', () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(gridTitles(wrapper)).toEqual(['STATION', 'POSITION', 'MOVEMENT', 'PACKET'])
  })

  it('adds a ROUTE grid, measured from the receiver, once a route is known', () => {
    const wrapper = mount(CommsAprsStationAccordion, {
      props: {
        station: station({ latitude: 52, longitude: 0, routes: [aprsRouteFixture()] }),
        receiver: [0, 51],
      },
    })
    expect(gridTitles(wrapper)).toEqual(['STATION', 'POSITION', 'MOVEMENT', 'ROUTE', 'PACKET'])
    expect(cellValue(wrapper, 'FROM RECEIVER')).toBe('111 KM N')
  })

  it('shows every field the beacon carried, formatted for reading', () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(cellValue(wrapper, 'CALLSIGN')).toBe('M0ABC-9')
    expect(cellValue(wrapper, 'TIME')).toBe(formatHeardTime(HEARD_MS))
    expect(cellValue(wrapper, 'LATITUDE')).toBe('54.97012')
    expect(cellValue(wrapper, 'LONGITUDE')).toBe('-1.61346')
    expect(cellValue(wrapper, 'ALTITUDE')).toBe('120 M')
    expect(cellValue(wrapper, 'COURSE')).toBe('12°')
    expect(cellValue(wrapper, 'SPEED')).toBe('64 KM/H')
    expect(cellValue(wrapper, 'PATH')).toBe('WIDE1-1,WIDE2-1')
    expect(cellValue(wrapper, 'COMMENT')).toBe('Rolling north')
  })

  it('shows the symbol as the map glyph, named by its type', () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(wrapper.get('[role="img"]').attributes('aria-label')).toBe('Car')
  })

  it('shows a dash for every field the beacon left out', () => {
    const wrapper = mount(CommsAprsStationAccordion, {
      props: {
        station: station({ altitude: null, course: null, speed: null, path: null, comment: null }),
      },
    })
    for (const label of ['ALTITUDE', 'COURSE', 'SPEED', 'PATH', 'COMMENT']) {
      expect(cellValue(wrapper, label)).toBe('—')
    }
  })

  it('hands the raw frame to the RAW disclosure', () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(wrapper.getComponent(CommsStationRawFrame).props('raw')).toBe('M0ABC-9>APRS:!x')
  })

  it('titles an object by its kind and says who placed it', () => {
    const wrapper = mount(CommsAprsStationAccordion, {
      props: { station: station({ callsign: 'FIELDDAY', kind: 'object', owner: 'G4OBJ' }) },
    })
    expect(gridTitles(wrapper)[0]).toBe('OBJECT')
    expect(cellValue(wrapper, 'NAME')).toBe('FIELDDAY')
    expect(cellValue(wrapper, 'PLACED BY')).toBe('G4OBJ')
    expect(() => cellValue(wrapper, 'CALLSIGN')).toThrow()
  })

  it('titles an item as ITEM, with a dash when its owner is unknown', () => {
    const wrapper = mount(CommsAprsStationAccordion, {
      props: { station: station({ callsign: 'NET', kind: 'item', owner: null }) },
    })
    expect(gridTitles(wrapper)[0]).toBe('ITEM')
    expect(cellValue(wrapper, 'PLACED BY')).toBe('—')
  })

  it('does not show PLACED BY for a station', () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(() => cellValue(wrapper, 'PLACED BY')).toThrow()
  })

  it('shows a weather report in place of the movement of a fixed weather station', () => {
    const wrapper = mount(CommsAprsStationAccordion, {
      props: {
        station: station({
          course: null,
          speed: null,
          weather: { temperature: 9.5 },
          weather_ms: HEARD_MS,
        }),
      },
    })
    expect(gridTitles(wrapper)).toEqual(['STATION', 'POSITION', 'WEATHER', 'PACKET'])
    expect(cellValue(wrapper, 'TEMPERATURE')).toBe('9.5 °C')
    expect(cellValue(wrapper, 'REPORTED')).toBe(formatHeardTime(HEARD_MS))
  })

  it('keeps MOVEMENT for a weather station that is moving', () => {
    for (const moving of [
      { course: 90, speed: null },
      { course: null, speed: 10 },
    ]) {
      const wrapper = mount(CommsAprsStationAccordion, {
        props: { station: station({ ...moving, weather: { humidity: 50 } }) },
      })
      expect(gridTitles(wrapper)).toContain('MOVEMENT')
    }
  })

  it('shows telemetry, titled by the station project when it names one', () => {
    const telemetry: AprsTelemetry = {
      sequence: '1',
      title: null,
      analog: [{ name: 'Battery', value: 12.5, unit: 'V' }],
      digital: [],
    }
    const plain = mount(CommsAprsStationAccordion, {
      props: { station: station({ telemetry, telemetry_ms: null }) },
    })
    expect(gridTitles(plain)).toContain('TELEMETRY')
    expect(cellValue(plain, 'Battery')).toBe('12.5 V')
    expect(() => cellValue(plain, 'REPORTED')).toThrow()

    const named = mount(CommsAprsStationAccordion, {
      props: { station: station({ telemetry: { ...telemetry, title: 'Balloon' } }) },
    })
    expect(gridTitles(named)).toContain('TELEMETRY · Balloon')
  })

  it("lists the station's own messages, and none for an object", () => {
    const messages = [
      aprsMessageFixture({ id: 1 }),
      aprsMessageFixture({ id: 2, sender: 'G0XYZ', addressee: 'G4AAA' }),
    ]
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station(), messages } })
    expect(wrapper.getComponent(CommsAprsStationMessages).props('messages')).toEqual([messages[0]])
    expect(gridTitles(wrapper)).toContain('MESSAGES')

    const placed = mount(CommsAprsStationAccordion, {
      props: {
        station: station({ callsign: 'M0ABC-9', kind: 'object', owner: 'G4OBJ' }),
        messages,
      },
    })
    expect(placed.findComponent(CommsAprsStationMessages).exists()).toBe(false)
  })

  it('shows no MESSAGES grid when the station has none', () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(wrapper.findComponent(CommsAprsStationMessages).exists()).toBe(false)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(CommsAprsStationAccordion, { props: { station: station() } })
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
