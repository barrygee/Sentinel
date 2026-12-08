import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import LandAprsIsServerControl from './LandAprsIsServerControl.vue'
import { useLandStore } from '../stores/land'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'

/**
 * Settings › LAND › Online Data Source — the APRS-IS host:port. The server
 * ends up in a plain-text TCP connection, so an unusable value must be marked
 * and never staged; blank is valid and means the default rotation.
 */

function input(wrapper: ReturnType<typeof mount>) {
  return wrapper.get('input')
}

describe('LandAprsIsServerControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
  })

  it('is named for assistive tech and shows the default rotation as its value when unset', async () => {
    const wrapper = mount(LandAprsIsServerControl)
    await flushPromises()
    expect(input(wrapper).attributes('aria-label')).toBe(
      'Online data source, APRS-IS server host and port',
    )
    // The real address in the box, like AIR's URL — not an empty box with a grey hint.
    expect((input(wrapper).element as HTMLInputElement).value).toBe('rotate.aprs2.net:14580')
    // Reading it back stages nothing.
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it.each(['', '   '])(
    'shows the default rotation for a blank stored server (%j)',
    async (stored) => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsIsServer: stored })
      const wrapper = mount(LandAprsIsServerControl)
      await flushPromises()
      expect((input(wrapper).element as HTMLInputElement).value).toBe('rotate.aprs2.net:14580')
      expect(useLandStore().aprsIsServer).toBe('rotate.aprs2.net:14580')
      expect(wrapper.emitted('stage')).toBeUndefined()
    },
  )

  it('hydrates the stored server from the land settings', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsIsServer: 'euro.aprs2.net:14580' })
    const wrapper = mount(LandAprsIsServerControl)
    await flushPromises()
    expect(settingsApi.getNamespace).toHaveBeenCalledWith('land')
    expect((input(wrapper).element as HTMLInputElement).value).toBe('euro.aprs2.net:14580')
    expect(useLandStore().aprsIsServer).toBe('euro.aprs2.net:14580')
  })

  it('reads a stored value that is not text as the default rotation', async () => {
    vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aprsIsServer: 14580 })
    mount(LandAprsIsServerControl)
    await flushPromises()
    expect(useLandStore().aprsIsServer).toBe('rotate.aprs2.net:14580')
  })

  it('stages a valid server and writes it only on APPLY', async () => {
    const wrapper = mount(LandAprsIsServerControl)
    await flushPromises()
    await input(wrapper).setValue('euro.aprs2.net:14580')
    expect(settingsApi.put).not.toHaveBeenCalled()
    const staged = wrapper.emitted('stage')!
    await (staged[staged.length - 1]![0] as () => unknown)()
    expect(settingsApi.put).toHaveBeenCalledWith('land', 'aprsIsServer', 'euro.aprs2.net:14580')
  })

  it('marks a server with no port, explains why, and stages nothing', async () => {
    const wrapper = mount(LandAprsIsServerControl)
    await flushPromises()
    await input(wrapper).setValue('rotate.aprs2.net')
    expect(input(wrapper).attributes('aria-invalid')).toBe('true')
    expect(wrapper.text()).toContain('Use host:port, e.g. rotate.aprs2.net:14580')
    expect(wrapper.emitted('stage')).toBeUndefined()
  })

  it('forwards commit on Enter', async () => {
    const wrapper = mount(LandAprsIsServerControl)
    await flushPromises()
    await input(wrapper).trigger('keydown.enter')
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('has no accessibility violations, valid or invalid', async () => {
    const wrapper = mount(LandAprsIsServerControl)
    await flushPromises()
    const rules = { rules: { region: { enabled: false } } }
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
    await input(wrapper).setValue('not a server')
    expect(await axe(wrapper.element, rules)).toHaveNoViolations()
  })
})
