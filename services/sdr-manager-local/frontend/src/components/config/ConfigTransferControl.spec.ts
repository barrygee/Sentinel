import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { SdrManagerApiError } from '@sentinel/shell-api/services/sdrManagerRequest'
import * as api from '../../api/sdrManagerLocalApi'
import type { LocalConfigFile } from '../../api/types'
import { useLocalAuthStore } from '../../stores/localAuthStore'
import { expectNoAxeViolations } from '../../testing/componentTestUtils'
import { makeAuthState } from '../../testing/factories'
import ConfigTransferControl from './ConfigTransferControl.vue'

vi.mock('../../api/sdrManagerLocalApi')

let createObjectUrl: ReturnType<typeof vi.fn>
let revokeObjectUrl: ReturnType<typeof vi.fn>
let anchorClicks: { href: string; download: string }[]

function mountControl(): VueWrapper {
  const auth = useLocalAuthStore()
  auth.loaded = true
  auth.passwordSet = false
  return mount(ConfigTransferControl)
}

function exportButton(wrapper: VueWrapper) {
  return wrapper.findAll('button').find((button) => button.text() === 'DOWNLOAD')!
}

describe('ConfigTransferControl', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
    vi.mocked(api.getAuthState).mockResolvedValue(makeAuthState({ password_set: false }))
    vi.mocked(api.listDevices).mockRejectedValue(new Error('offline'))
    createObjectUrl = vi.fn(() => 'blob:config')
    revokeObjectUrl = vi.fn()
    Object.assign(URL, { createObjectURL: createObjectUrl, revokeObjectURL: revokeObjectUrl })
    anchorClicks = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      anchorClicks.push({ href: this.href, download: this.download })
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('is a settings card whose note reads at the description size', () => {
    const card = mountControl().get('.sdr-devices-accordion')
    expect(card.get('.sdr-devices-note').text()).toContain(
      'Passwords are never written to the file',
    )
  })

  it('puts DOWNLOAD on the editor’s FORMAT row, with no separate IMPORT heading', () => {
    const wrapper = mountControl()
    const row = wrapper.get('.config-inline-editor-actions')
    expect(row.findAll('button').map((each) => each.text())).toEqual(['FORMAT', 'DOWNLOAD'])
    expect(wrapper.find('h4').exists()).toBe(false)
  })

  it('passes its inline editor’s staged change on for APPLY CHANGES', async () => {
    const wrapper = mountControl()
    const apply = async () => undefined
    wrapper.findComponent({ name: 'ConfigInlineEditor' }).vm.$emit('stage', apply)
    expect(wrapper.emitted('stage')).toEqual([[apply]])
  })

  describe('export', () => {
    it('saves the exported configuration as a pretty-printed JSON file', async () => {
      vi.mocked(api.getConfig).mockResolvedValue({ version: 1, devices: [] })
      const wrapper = mountControl()
      await exportButton(wrapper).trigger('click')
      await flushPromises()
      expect(anchorClicks).toEqual([
        { href: 'blob:config', download: 'sdr-manager-local-config.json' },
      ])
      const blob = createObjectUrl.mock.calls[0]![0] as Blob
      expect(blob.type).toBe('application/json')
      expect(await blob.text()).toBe(`${JSON.stringify({ version: 1, devices: [] }, null, 2)}\n`)
      expect(revokeObjectUrl).toHaveBeenCalledWith('blob:config')
    })

    it('disables the button while the file is being fetched', async () => {
      let finish: (value: LocalConfigFile) => void = () => undefined
      vi.mocked(api.getConfig).mockReturnValue(new Promise((resolve) => (finish = resolve)))
      const wrapper = mountControl()
      await exportButton(wrapper).trigger('click')
      expect(exportButton(wrapper).attributes('disabled')).toBeDefined()
      finish({})
      await flushPromises()
      expect(exportButton(wrapper).attributes('disabled')).toBeUndefined()
    })

    it('shows an alert, saves nothing and re-enables the button when the export fails', async () => {
      vi.mocked(api.getConfig).mockRejectedValue(
        new SdrManagerApiError(401, 'unauthorized', 'Sign in first.'),
      )
      const wrapper = mountControl()
      await exportButton(wrapper).trigger('click')
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe('Sign in first.')
      expect(anchorClicks).toEqual([])
      expect(exportButton(wrapper).attributes('disabled')).toBeUndefined()
    })

    it('falls back to a plain sentence for an error that is not from the API', async () => {
      vi.mocked(api.getConfig).mockRejectedValue(new TypeError('network'))
      const wrapper = mountControl()
      await exportButton(wrapper).trigger('click')
      await flushPromises()
      expect(wrapper.get('[role="alert"]').text()).toBe(
        'Could not read this machine’s configuration.',
      )
    })
  })

  it('shows the pointer instead of the card while this browser is signed out', () => {
    const auth = useLocalAuthStore()
    auth.loaded = true
    auth.passwordSet = true
    auth.authenticated = false
    const wrapper = mount(ConfigTransferControl)
    expect(wrapper.find('.config-transfer').exists()).toBe(false)
    expect(wrapper.text()).toContain('Sign in under SDR Manager Password')
  })

  it('has no accessibility violations, including with an error showing', async () => {
    vi.mocked(api.getConfig).mockRejectedValue(new TypeError('network'))
    const wrapper = mountControl()
    await expectNoAxeViolations(wrapper)
    await exportButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await expectNoAxeViolations(wrapper)
  })
})
