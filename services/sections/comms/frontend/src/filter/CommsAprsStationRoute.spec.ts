import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import CommsAprsStationRoute from './CommsAprsStationRoute.vue'
import type { AprsRoute } from '../stores/comms'
import type { RoutePoint } from '../utils/aprsRoutes'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import {
  APRS_FIXTURE_HEARD_MS,
  aprsHopFixture,
  aprsRouteFixture,
  aprsStationFixture,
} from '../testing/aprsFixtures'
import { cellLabels, cellValue, gridTitles } from '../testing/dataCells'

function mountRoute(routes: AprsRoute[], receiver: RoutePoint | null = [0, 51]) {
  const station = aprsStationFixture({ latitude: 52, longitude: 0, routes })
  return mount(CommsAprsStationRoute, { props: { station, receiver } })
}
const relayed = aprsRouteFixture([aprsHopFixture()])

describe('CommsAprsStationRoute', () => {
  it('lists each way the latest packet arrived, once', () => {
    const wrapper = mountRoute([
      relayed,
      aprsRouteFixture([aprsHopFixture()], { path: 'MB7UAA*,WIDE2-1' }),
      aprsRouteFixture(),
    ])
    expect(gridTitles(wrapper)).toEqual(['ROUTE'])
    expect(wrapper.findAll('li').map((item) => item.text())).toEqual(['MB7UAA', 'DIRECT'])
  })

  it('says how far the station is, when the receiver’s position is known', () => {
    expect(cellValue(mountRoute([relayed]), 'FROM RECEIVER')).toBe('111 KM N')
    expect(cellLabels(mountRoute([relayed], null))).toEqual(['HEARD'])
  })

  it('says when it was last heard direct, only if its latest packet was not', () => {
    const earlierMs = APRS_FIXTURE_HEARD_MS - 60_000
    const earlier = aprsRouteFixture([], { last_heard_ms: earlierMs })
    expect(cellValue(mountRoute([relayed, earlier]), 'LAST HEARD DIRECT')).toBe(
      formatHeardTime(earlierMs),
    )
    expect(cellLabels(mountRoute([aprsRouteFixture(), earlier]))).not.toContain('LAST HEARD DIRECT')
    expect(cellLabels(mountRoute([relayed]))).not.toContain('LAST HEARD DIRECT')
  })

  it('has no accessibility violations', async () => {
    expect(
      await axe(mountRoute([relayed]).element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
