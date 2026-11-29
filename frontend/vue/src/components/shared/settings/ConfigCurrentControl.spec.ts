import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { enableAutoUnmount, mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import ConfigCurrentControl from './ConfigCurrentControl.vue'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import {
  FakeJsonCodeEditor,
  fakeJsonCodeEditorFormat,
} from '@sentinel/shell-api/testing/fakeJsonCodeEditor'

// Every mount registers a document listener; unmount so earlier tests' instances
// cannot answer a later test's event.
enableAutoUnmount(afterEach)

const LOCATION_LS_KEY = 'sentinel_user_location'

function stubFetch(payload: unknown, ok = true): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status: 500,
    statusText: 'Server Error',
    json: async () => payload,
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Mounts the control with the editor swapped for a plain textarea (Monaco can't run in jsdom). */
function mountControl() {
  return mount(ConfigCurrentControl, {
    global: { stubs: { JsonCodeEditor: FakeJsonCodeEditor } },
  })
}

/** The editor (the fake textarea): always on screen, as the card folds it away instead. */
async function openEditor(wrapper: ReturnType<typeof mountControl>) {
  await flushPromises()
  return wrapper.find('textarea')
}

describe('ConfigCurrentControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    stubFetch({ app: { location: { latitude: 51, longitude: 0 } } })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads and pretty-prints the live config on mount', async () => {
    const wrapper = mountControl()
    await flushPromises()
    const editor = await openEditor(wrapper)
    expect((editor.element as HTMLTextAreaElement).value).toContain('"latitude"')
    expect(editor.attributes('aria-label')).toBe('Editable Sentinel settings JSON')
  })

  it('shows a load failure message', async () => {
    stubFetch({}, false)
    const wrapper = mountControl()
    await flushPromises()
    expect(((await openEditor(wrapper)).element as HTMLTextAreaElement).value).toContain(
      'Failed to load config',
    )
  })

  it('reloads on panel open and skips reload while dirty', async () => {
    const fetchMock = stubFetch({ app: {} })
    const wrapper = mountControl()
    await flushPromises()
    const store = useSettingsStore()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    store.openPanel()
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    // Editing makes it dirty: reopening the panel then leaves the edit alone.
    const editor = await openEditor(wrapper)
    await editor.setValue('{}')
    store.closePanel()
    await flushPromises()
    store.openPanel()
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('refetches the config when another control announces a settings change', async () => {
    const fetchMock = stubFetch({ app: {} })
    mountControl()
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    document.dispatchEvent(new CustomEvent('sentinel:settings-changed'))
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('keeps unsaved JSON edits when a settings change is announced', async () => {
    const fetchMock = stubFetch({ app: {} })
    const wrapper = mountControl()
    await flushPromises()
    const editor = await openEditor(wrapper)
    const callsBeforeEdit = fetchMock.mock.calls.length
    await editor.setValue('{"app": {"edited": true}}')
    document.dispatchEvent(new CustomEvent('sentinel:settings-changed'))
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(callsBeforeEdit)
    expect((wrapper.find('textarea').element as HTMLTextAreaElement).value).toContain('"edited"')
  })

  it('stops refetching on settings changes once unmounted', async () => {
    const fetchMock = stubFetch({ app: {} })
    const wrapper = mountControl()
    await flushPromises()
    wrapper.unmount()
    document.dispatchEvent(new CustomEvent('sentinel:settings-changed'))
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('uploads a valid config and keeps a valid location', async () => {
    const uploaded = vi.fn()
    document.addEventListener('sentinel:config-uploaded', uploaded)
    localStorage.setItem(LOCATION_LS_KEY, JSON.stringify({ latitude: 51, longitude: 0 }))
    const fetchMock = stubFetch({})
    const wrapper = mountControl()
    await flushPromises()
    await (await openEditor(wrapper)).setValue('{"app":{"location":{"latitude":51,"longitude":0}}}')
    const staged = wrapper.emitted('stage')!.at(-1)![0] as () => Promise<unknown>
    await staged()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/settings/config/upload',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(localStorage.getItem(LOCATION_LS_KEY)).not.toBeNull()
    expect(uploaded).toHaveBeenCalled()
    document.removeEventListener('sentinel:config-uploaded', uploaded)
  })

  it('clears the cached location when the config has no location', async () => {
    localStorage.setItem(LOCATION_LS_KEY, JSON.stringify({ latitude: 51, longitude: 0 }))
    stubFetch({})
    const wrapper = mountControl()
    await flushPromises()
    await (await openEditor(wrapper)).setValue('{"app":{}}')
    await (wrapper.emitted('stage')!.at(-1)![0] as () => Promise<unknown>)()
    expect(localStorage.getItem(LOCATION_LS_KEY)).toBeNull()
  })

  it('clears the cached location when the config location is invalid', async () => {
    localStorage.setItem(LOCATION_LS_KEY, JSON.stringify({ latitude: 51, longitude: 0 }))
    stubFetch({})
    const wrapper = mountControl()
    await flushPromises()
    await (
      await openEditor(wrapper)
    ).setValue('{"app":{"location":{"latitude":"","longitude":""}}}')
    await (wrapper.emitted('stage')!.at(-1)![0] as () => Promise<unknown>)()
    expect(localStorage.getItem(LOCATION_LS_KEY)).toBeNull()
  })

  it('does not broadcast a config upload when the POST fails', async () => {
    const uploaded = vi.fn()
    document.addEventListener('sentinel:config-uploaded', uploaded)
    const wrapper = mountControl()
    await flushPromises()
    await (await openEditor(wrapper)).setValue('{"app":{}}')
    stubFetch({}, false)
    await (wrapper.emitted('stage')!.at(-1)![0] as () => Promise<unknown>)()
    expect(uploaded).not.toHaveBeenCalled()
    document.removeEventListener('sentinel:config-uploaded', uploaded)
  })

  it('throws from the staged callback for invalid JSON', async () => {
    const wrapper = mountControl()
    await flushPromises()
    await (await openEditor(wrapper)).setValue('{ not json')
    const staged = wrapper.emitted('stage')!.at(-1)![0] as () => Promise<unknown>
    expect(() => staged()).toThrow()
  })

  it('shows the editor at once, with FORMAT as its only button: the card is the toggle, Export All the export', async () => {
    fakeJsonCodeEditorFormat.mockClear()
    const wrapper = mountControl()
    await flushPromises()
    expect(wrapper.find('textarea').exists()).toBe(true)
    const buttons = wrapper.findAll('.settings-config-btn')
    expect(buttons.map((button) => button.text())).toEqual(['FORMAT'])
    await buttons[0]!.trigger('click')
    expect(fakeJsonCodeEditorFormat).toHaveBeenCalledTimes(1)
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountControl()
    await flushPromises()
    expect(
      await axe(wrapper.html(), {
        rules: { region: { enabled: false } },
      }),
    ).toHaveNoViolations()
  })
})
