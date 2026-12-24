import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import CommsAprsReportGrid from './CommsAprsReportGrid.vue'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import { APRS_FIXTURE_HEARD_MS } from '../testing/aprsFixtures'
import { cellLabels, cellValue, gridTitles } from '../testing/dataCells'

const cells = [
  { label: 'TEMPERATURE', value: '9.5 °C' },
  { label: 'HUMIDITY', value: '80%' },
]

describe('CommsAprsReportGrid', () => {
  it('shows its readings under its title, ending with when it was reported', () => {
    const wrapper = mount(CommsAprsReportGrid, {
      props: { title: 'WEATHER', cells, reportedMs: APRS_FIXTURE_HEARD_MS },
    })
    expect(gridTitles(wrapper)).toEqual(['WEATHER'])
    expect(cellLabels(wrapper)).toEqual(['TEMPERATURE', 'HUMIDITY', 'REPORTED'])
    expect(cellValue(wrapper, 'HUMIDITY')).toBe('80%')
    expect(cellValue(wrapper, 'REPORTED')).toBe(formatHeardTime(APRS_FIXTURE_HEARD_MS))
  })

  it('leaves the time out when it is unknown', () => {
    const wrapper = mount(CommsAprsReportGrid, {
      props: { title: 'TELEMETRY', cells, reportedMs: null },
    })
    expect(cellLabels(wrapper)).toEqual(['TEMPERATURE', 'HUMIDITY'])
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(CommsAprsReportGrid, {
      props: { title: 'WEATHER', cells, reportedMs: APRS_FIXTURE_HEARD_MS },
    })
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
