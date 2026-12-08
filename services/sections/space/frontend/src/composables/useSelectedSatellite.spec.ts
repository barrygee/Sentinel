import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, shallowRef, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import type { SatelliteControl } from '../controls/satellite/SatelliteControl'
import { useSelectedSatellite, type SelectedSatellite } from './useSelectedSatellite'

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function fakeControl(activeNoradId: string, activeSatelliteName: string): SatelliteControl {
  return { activeNoradId, activeSatelliteName } as unknown as SatelliteControl
}

function host(control: Ref<SatelliteControl | null>): Ref<SelectedSatellite | null> {
  let selected!: Ref<SelectedSatellite | null>
  wrapper = mount(
    defineComponent({
      setup() {
        selected = useSelectedSatellite(() => control.value)
        return () => h('div')
      },
    }),
  )
  return selected
}

function select(noradId: string, name: string): void {
  document.dispatchEvent(new CustomEvent('satellite-selected', { detail: { noradId, name } }))
}

describe('useSelectedSatellite', () => {
  it('is null before the map has a control', () => {
    expect(host(shallowRef(null)).value).toBeNull()
  })

  it('reads the selected satellite from the control, and again when the control changes', async () => {
    const control = shallowRef<SatelliteControl | null>(fakeControl('61779', 'ALTAIR (RS65S)'))
    const selected = host(control)
    expect(selected.value).toEqual({ noradId: '61779', name: 'ALTAIR (RS65S)' })
    control.value = fakeControl('25544', 'ISS (ZARYA)')
    await nextTick()
    expect(selected.value).toEqual({ noradId: '25544', name: 'ISS (ZARYA)' })
  })

  it('names a satellite by its id when the control has no name for it', () => {
    expect(host(shallowRef(fakeControl('61779', ''))).value).toEqual({
      noradId: '61779',
      name: '61779',
    })
  })

  it('is null when the control has nothing selected', () => {
    expect(host(shallowRef(fakeControl('', ''))).value).toBeNull()
  })

  it('follows satellite-selected, falling back to the id for a blank name', () => {
    const selected = host(shallowRef(null))
    select('27607', 'SO-50')
    expect(selected.value).toEqual({ noradId: '27607', name: 'SO-50' })
    select('27607', '')
    expect(selected.value).toEqual({ noradId: '27607', name: '27607' })
    select('', '')
    expect(selected.value).toBeNull()
  })

  it('stops listening once its component is gone', () => {
    const selected = host(shallowRef(null))
    wrapper!.unmount()
    wrapper = null
    select('27607', 'SO-50')
    expect(selected.value).toBeNull()
  })
})
