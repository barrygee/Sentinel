import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import CommsAprsReceiverRange from './CommsAprsReceiverRange.vue'
import { useCommsStore } from '../stores/comms'
import { aprsHopFixture, aprsRouteFixture, aprsStationFixture } from '../testing/aprsFixtures'
import { cellValue } from '../testing/dataCells'

describe('CommsAprsReceiverRange', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const store = useCommsStore()
    store.setAprsReceiverPosition([0, 51])
    store.aprsStations = [
      aprsStationFixture({ latitude: 52, longitude: 0, routes: [aprsRouteFixture()] }),
      aprsStationFixture({
        callsign: 'G4FAR',
        latitude: 53,
        longitude: 0,
        routes: [aprsRouteFixture([aprsHopFixture()])],
      }),
    ]
  })

  async function mountOpen() {
    const wrapper = mount(CommsAprsReceiverRange)
    await wrapper.get('button').trigger('click')
    return wrapper
  }

  it('is folded until opened', async () => {
    const wrapper = mount(CommsAprsReceiverRange)
    const toggle = wrapper.get('button')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('sums up what the receiver hears', async () => {
    const wrapper = await mountOpen()
    expect(cellValue(wrapper, 'HEARD DIRECT')).toBe('1 OF 2')
    expect(cellValue(wrapper, 'FURTHEST DIRECT')).toBe('M0ABC-9 · 111 KM')
    expect(cellValue(wrapper, 'FURTHEST VIA DIGI')).toBe('G4FAR · 222 KM')
    expect(wrapper.find('.comms-aprs-range-note').exists()).toBe(false)
  })

  it('says what is missing when the receiver’s position is unknown', async () => {
    useCommsStore().setAprsReceiverPosition(null)
    const wrapper = await mountOpen()
    expect(cellValue(wrapper, 'FURTHEST DIRECT')).toBe('—')
    expect(wrapper.get('.comms-aprs-range-note').text()).toContain('receiver’s location')
  })

  it('has no accessibility violations', async () => {
    const wrapper = await mountOpen()
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
