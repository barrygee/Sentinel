import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import CommsAprsMessageDetails from './CommsAprsMessageDetails.vue'
import CommsStationRawFrame from './CommsStationRawFrame.vue'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import { APRS_FIXTURE_HEARD_MS, aprsMessageFixture } from '../testing/aprsFixtures'
import { cellLabels, cellValue, gridTitles } from '../testing/dataCells'

const FIRST_HEARD_MS = APRS_FIXTURE_HEARD_MS - 60_000

describe('CommsAprsMessageDetails', () => {
  it('shows who sent a message to whom, when, its number and delivery', () => {
    const wrapper = mount(CommsAprsMessageDetails, {
      props: {
        message: aprsMessageFixture({ first_heard_ms: FIRST_HEARD_MS, acknowledged: true }),
      },
    })
    expect(gridTitles(wrapper)).toEqual(['MESSAGE', 'PACKET'])
    expect(cellValue(wrapper, 'FROM')).toBe('M0ABC-9')
    expect(cellValue(wrapper, 'TO')).toBe('G0XYZ')
    expect(cellValue(wrapper, 'TIME')).toBe(formatHeardTime(APRS_FIXTURE_HEARD_MS))
    expect(cellValue(wrapper, 'NUMBER')).toBe('42')
    expect(cellValue(wrapper, 'DELIVERED')).toBe('ACKED')
    expect(cellValue(wrapper, 'FIRST HEARD')).toBe(formatHeardTime(FIRST_HEARD_MS))
    expect(cellValue(wrapper, 'TEXT')).toBe('Meet on S20')
    expect(cellValue(wrapper, 'PATH')).toBe('WIDE1-1')
    expect(wrapper.getComponent(CommsStationRawFrame).props('raw')).toBe(
      'M0ABC-9>APRS::G0XYZ    :Meet on S20{42',
    )
  })

  it('shows dashes for what a message left out', () => {
    const wrapper = mount(CommsAprsMessageDetails, {
      props: { message: aprsMessageFixture({ message_id: null, path: null }) },
    })
    expect(cellValue(wrapper, 'NUMBER')).toBe('—')
    expect(cellValue(wrapper, 'DELIVERED')).toBe('—')
    expect(cellValue(wrapper, 'PATH')).toBe('—')
  })

  it('shows a bulletin by its address, without number or delivery', () => {
    const wrapper = mount(CommsAprsMessageDetails, {
      props: {
        message: aprsMessageFixture({
          kind: 'group-bulletin',
          addressee: null,
          message_id: null,
          bulletin_id: '2',
          bulletin_group: 'WX',
        }),
      },
    })
    expect(gridTitles(wrapper)[0]).toBe('BULLETIN')
    expect(cellValue(wrapper, 'TO')).toBe('BLN2WX')
    expect(cellLabels(wrapper)).not.toContain('NUMBER')
    expect(cellLabels(wrapper)).not.toContain('DELIVERED')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(CommsAprsMessageDetails, { props: { message: aprsMessageFixture() } })
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
