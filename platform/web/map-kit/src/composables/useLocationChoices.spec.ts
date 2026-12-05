import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { ref } from 'vue'
import type { RadioSite } from '@sentinel/shell-api/shell/radioSitesCapability'
import { useSdrManagerSitesStore } from '@sentinel/shell-api/stores/sdrManagerSites'
import { useLocationChoices, type LatLon, type LocationChoiceSetting } from './useLocationChoices'

/**
 * The shared list of places a setting can be centred on (range-ring origin,
 * Land's APRS-IS centre). What matters: this machine first and only once, a
 * choice pinned to this machine's own SDR host shown as "This machine", and no
 * choosing a position that does not exist.
 */

function site(overrides: Partial<RadioSite> = {}): RadioSite {
  return {
    id: 7,
    name: 'Gateshead',
    address: '192.168.1.60',
    port: 8000,
    reachable: true,
    latitude: 54.95,
    longitude: -1.53,
    updated_at: null,
    ...overrides,
  }
}

const userSetting = (): LocationChoiceSetting => ({ kind: 'user', sdrManagerHostId: null })
const hostSetting = (id: number): LocationChoiceSetting => ({
  kind: 'sdr-manager',
  sdrManagerHostId: id,
})

describe('useLocationChoices', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('lists this machine first, then each other host, with the current one selected', () => {
    useSdrManagerSitesStore().sites = [site(), site({ id: 8, name: 'Coastal' })]
    const choices = useLocationChoices(
      ref(hostSetting(8)),
      ref<LatLon | null>({ lat: 51.5, lon: -0.12 }),
    )
    expect(choices.value.map((choice) => [choice.key, choice.selected])).toEqual([
      ['user', false],
      ['sdr-manager:7', false],
      ['sdr-manager:8', true],
    ])
  })

  it('gives a host its distance from this machine, and this machine bare coordinates', () => {
    useSdrManagerSitesStore().sites = [site()]
    const choices = useLocationChoices(
      ref(userSetting()),
      ref<LatLon | null>({ lat: 54.95, lon: -1.6 }),
    )
    expect(choices.value[0]!.detail).not.toContain('NM')
    expect(choices.value[1]!.detail).toMatch(/ - \d+ NM$/)
  })

  it('omits the distance when this machine has no position, and disables it', () => {
    useSdrManagerSitesStore().sites = [site()]
    const choices = useLocationChoices(ref(userSetting()), ref<LatLon | null>(null))
    expect(choices.value[0]).toMatchObject({ disabled: true, detail: 'Set your location first' })
    expect(choices.value[1]!.detail).not.toContain('NM')
    expect(choices.value[1]!.disabled).toBe(false)
  })

  it('uses the caller’s wording for a machine with no position', () => {
    const choices = useLocationChoices(
      ref(userSetting()),
      ref<LatLon | null>(null),
      'Save one first',
    )
    expect(choices.value[0]!.detail).toBe('Save one first')
  })

  it('shows a choice pinned to this machine’s own host as "This machine", listing it once', () => {
    useSdrManagerSitesStore().sites = [site({ id: 2, is_local: true }), site()]
    const choices = useLocationChoices(ref(hostSetting(2)), ref<LatLon | null>({ lat: 1, lon: 1 }))
    expect(choices.value.map((choice) => choice.key)).toEqual(['user', 'sdr-manager:7'])
    expect(choices.value[0]!.selected).toBe(true)
  })

  it('selects nothing for a host that has left the fleet', () => {
    useSdrManagerSitesStore().sites = [site()]
    const choices = useLocationChoices(ref(hostSetting(99)), ref<LatLon | null>({ lat: 1, lon: 1 }))
    expect(choices.value.some((choice) => choice.selected)).toBe(false)
  })

  it('follows the setting and the location as they change', () => {
    useSdrManagerSitesStore().sites = [site()]
    const setting = ref(userSetting())
    const location = ref<LatLon | null>(null)
    const choices = useLocationChoices(setting, location)
    location.value = { lat: 1, lon: 1 }
    setting.value = hostSetting(7)
    expect(choices.value[0]!.disabled).toBe(false)
    expect(choices.value[1]!.selected).toBe(true)
  })
})
