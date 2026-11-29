import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useSettingsStore } from './settings'

describe('settings store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('has the expected initial state', () => {
    const store = useSettingsStore()
    expect(store.open).toBe(false)
    expect(store.activeSection).toBeNull()
    expect(store.allSettings).toEqual({})
  })

  it('openPanel opens the panel and sets the active section when given one', () => {
    const store = useSettingsStore()
    store.openPanel('air')
    expect(store.open).toBe(true)
    expect(store.activeSection).toBe('air')
  })

  it('openPanel without a section leaves the active section unchanged', () => {
    const store = useSettingsStore()
    store.openPanel('air')
    store.openPanel()
    expect(store.open).toBe(true)
    expect(store.activeSection).toBe('air')
  })

  it('openSdrManagerHost opens Settings › SDR and flags the host to open', () => {
    const store = useSettingsStore()
    store.openSdrManagerHost(7)
    expect(store.open).toBe(true)
    expect(store.activeSection).toBe('sdr')
    expect(store.focusSdrManagerHostId).toBe(7)
  })

  it('starts with no SDR host in focus', () => {
    expect(useSettingsStore().focusSdrManagerHostId).toBeNull()
  })

  it('openSdrManagerHost replaces an earlier request rather than queueing it', () => {
    const store = useSettingsStore()
    store.openSdrManagerHost(7)
    store.openSdrManagerHost(9)
    expect(store.focusSdrManagerHostId).toBe(9)
  })

  it('clearSdrManagerHostFocus forgets the request, so a later manual visit opens as usual', () => {
    const store = useSettingsStore()
    store.openSdrManagerHost(7)
    store.clearSdrManagerHostFocus()
    expect(store.focusSdrManagerHostId).toBeNull()
    // The panel itself stays open — only the pending expand is dropped.
    expect(store.open).toBe(true)
    expect(store.activeSection).toBe('sdr')
  })

  it('clearSdrManagerHostFocus with nothing in focus is a safe no-op', () => {
    const store = useSettingsStore()
    expect(() => store.clearSdrManagerHostFocus()).not.toThrow()
    expect(store.focusSdrManagerHostId).toBeNull()
  })

  it('closePanel closes the panel and dispatches a close event', () => {
    const store = useSettingsStore()
    store.openPanel()
    const dispatchSpy = vi.spyOn(document, 'dispatchEvent')
    store.closePanel()
    expect(store.open).toBe(false)
    expect(dispatchSpy).toHaveBeenCalledOnce()
    expect((dispatchSpy.mock.calls[0]![0] as Event).type).toBe('settings-panel-closed')
  })

  it('togglePanel flips the open state', () => {
    const store = useSettingsStore()
    store.togglePanel()
    expect(store.open).toBe(true)
    store.togglePanel()
    expect(store.open).toBe(false)
  })

  it('toggleSidebar flips the settings sidebar visibility (open by default)', () => {
    const store = useSettingsStore()
    expect(store.sidebarOpen).toBe(true)
    store.toggleSidebar()
    expect(store.sidebarOpen).toBe(false)
    store.toggleSidebar()
    expect(store.sidebarOpen).toBe(true)
  })

  it('setSetting creates the namespace when absent and stores the value', () => {
    const store = useSettingsStore()
    store.setSetting('air', 'showLabels', true)
    expect(store.allSettings).toEqual({ air: { showLabels: true } })
  })

  it('setSetting reuses an existing namespace', () => {
    const store = useSettingsStore()
    store.setSetting('air', 'a', 1)
    store.setSetting('air', 'b', 2)
    expect(store.allSettings.air).toEqual({ a: 1, b: 2 })
  })

  it('getSetting returns the stored value or the fallback', () => {
    const store = useSettingsStore()
    store.setSetting('air', 'count', 5)
    expect(store.getSetting('air', 'count', 0)).toBe(5)
    expect(store.getSetting('air', 'missing', 9)).toBe(9)
    expect(store.getSetting('absent', 'x', 'fallback')).toBe('fallback')
  })

  describe('loadAll', () => {
    it('replaces allSettings on a successful response', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ air: { x: 1 } }) }),
      )
      const store = useSettingsStore()
      await store.loadAll()
      expect(store.allSettings).toEqual({ air: { x: 1 } })
    })

    it('leaves allSettings unchanged when the response is not ok', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
      const store = useSettingsStore()
      await store.loadAll()
      expect(store.allSettings).toEqual({})
    })

    it('swallows fetch errors', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
      const store = useSettingsStore()
      await expect(store.loadAll()).resolves.toBeUndefined()
      expect(store.allSettings).toEqual({})
    })
  })

  describe('put', () => {
    it('updates local state and PUTs the value to the API', async () => {
      const fetchMock = vi.fn().mockResolvedValue({ ok: true })
      vi.stubGlobal('fetch', fetchMock)
      const store = useSettingsStore()
      await store.put('air', 'showLabels', false)
      expect(store.getSetting('air', 'showLabels', true)).toBe(false)
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/settings/air/showLabels',
        expect.objectContaining({ method: 'PUT', body: JSON.stringify({ value: false }) }),
      )
    })

    it('still updates local state when the request fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
      const store = useSettingsStore()
      await store.put('air', 'showLabels', false)
      expect(store.getSetting('air', 'showLabels', true)).toBe(false)
    })

    it('announces the change so the config JSON editor can refresh', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }))
      const listener = vi.fn()
      document.addEventListener('sentinel:settings-changed', listener)
      await useSettingsStore().put('air', 'showLabels', false)
      expect(listener).toHaveBeenCalledTimes(1)
      document.removeEventListener('sentinel:settings-changed', listener)
    })

    it('does not announce a change when the request fails', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
      const listener = vi.fn()
      document.addEventListener('sentinel:settings-changed', listener)
      await useSettingsStore().put('air', 'showLabels', false)
      expect(listener).not.toHaveBeenCalled()
      document.removeEventListener('sentinel:settings-changed', listener)
    })
  })

  describe('folded Settings groups', () => {
    it('starts with every group folded', () => {
      const store = useSettingsStore()
      expect(store.expandedGroups).toEqual([])
      expect(store.isGroupCollapsed('air:DATA SOURCES')).toBe(true)
    })

    it('unfolds a group, then folds it again', () => {
      const store = useSettingsStore()
      store.toggleGroup('air:DATA SOURCES')
      expect(store.isGroupCollapsed('air:DATA SOURCES')).toBe(false)
      store.toggleGroup('air:DATA SOURCES')
      expect(store.isGroupCollapsed('air:DATA SOURCES')).toBe(true)
      expect(store.expandedGroups).toEqual([])
    })

    it('unfolds each group on its own, the same label in another section included', () => {
      const store = useSettingsStore()
      store.toggleGroup('air:DATA SOURCES')
      store.toggleGroup('air:LABELS')
      store.toggleGroup('air:LABELS')

      expect(store.isGroupCollapsed('air:DATA SOURCES')).toBe(false)
      expect(store.isGroupCollapsed('air:LABELS')).toBe(true)
      expect(store.isGroupCollapsed('sea:DATA SOURCES')).toBe(true)
    })

    it('folds every group again when Settings opens', () => {
      const store = useSettingsStore()
      store.openPanel('air')
      store.toggleGroup('air:DATA SOURCES')
      store.closePanel()
      store.openPanel('air')
      expect(store.isGroupCollapsed('air:DATA SOURCES')).toBe(true)
    })

    it('keeps open groups while Settings is already open and moves to another section', () => {
      const store = useSettingsStore()
      store.openPanel('air')
      store.toggleGroup('air:DATA SOURCES')
      store.openPanel('sea')
      expect(store.isGroupCollapsed('air:DATA SOURCES')).toBe(false)
    })
  })
})
