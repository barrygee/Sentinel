import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import CommsAprsStationMessages from './CommsAprsStationMessages.vue'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'
import { APRS_FIXTURE_HEARD_MS, aprsMessageFixture } from '../testing/aprsFixtures'
import { cellLabels, cellValue, gridTitles } from '../testing/dataCells'

const heard = formatHeardTime(APRS_FIXTURE_HEARD_MS)

const messages = [
  aprsMessageFixture({ id: 1, text: 'Meet on S20', acknowledged: true }),
  aprsMessageFixture({ id: 2, sender: 'G0XYZ', addressee: 'M0ABC-9', text: 'On my way' }),
  aprsMessageFixture({
    id: 3,
    kind: 'bulletin',
    addressee: null,
    bulletin_id: '1',
    text: 'Net tonight',
  }),
]

function mountMessages() {
  return mount(CommsAprsStationMessages, { props: { callsign: 'M0ABC-9', messages } })
}

describe('CommsAprsStationMessages', () => {
  it('heads each message by its direction and time, marking acknowledged ones', () => {
    const wrapper = mountMessages()
    expect(gridTitles(wrapper)).toEqual(['MESSAGES'])
    expect(cellLabels(wrapper)).toEqual([
      `TO G0XYZ · ${heard} · ACKED`,
      `FROM G0XYZ · ${heard}`,
      `TO BLN1 · ${heard}`,
    ])
  })

  it('shows each message text', () => {
    const wrapper = mountMessages()
    expect(cellValue(wrapper, `FROM G0XYZ · ${heard}`)).toBe('On my way')
    expect(cellValue(wrapper, `TO BLN1 · ${heard}`)).toBe('Net tonight')
  })

  it('has no accessibility violations', async () => {
    expect(
      await axe(mountMessages().element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
