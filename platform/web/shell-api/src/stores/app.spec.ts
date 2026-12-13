import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useAppStore } from './app'

describe('app store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('has the expected initial state', () => {
    const store = useAppStore()
    // Off grid first: nothing reaches for the internet until a mode is read.
    expect(store.connectivityMode).toBe('offgrid')
    expect(store.isOnline).toBe(false)
    expect(store.enabledDomains).toEqual(['air', 'space', 'sea', 'land', 'sdr'])
    expect(store.notificationSound).toBe(false)
    expect(store.sideMenuOpen).toBe(true)
    expect(store.machineName).toBe('')
    expect(store.thisMachineLabel).toBe('This machine')
  })

  it('toggleSideMenu flips the map right-rail visibility', () => {
    const store = useAppStore()
    expect(store.sideMenuOpen).toBe(true)
    store.toggleSideMenu()
    expect(store.sideMenuOpen).toBe(false)
    store.toggleSideMenu()
    expect(store.sideMenuOpen).toBe(true)
  })

  it('reads notificationSound=true from localStorage on creation', () => {
    localStorage.setItem('appNotificationSound', '1')
    const store = useAppStore()
    expect(store.notificationSound).toBe(true)
  })

  it('defaults notificationSound to false when localStorage access throws', () => {
    vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('SecurityError')
    })
    const store = useAppStore()
    expect(store.notificationSound).toBe(false)
  })

  it('setNotificationSound updates state and persists to localStorage', () => {
    const store = useAppStore()
    store.setNotificationSound(true)
    expect(store.notificationSound).toBe(true)
    expect(localStorage.getItem('appNotificationSound')).toBe('1')
    store.setNotificationSound(false)
    expect(store.notificationSound).toBe(false)
    expect(localStorage.getItem('appNotificationSound')).toBe('0')
  })

  it('setConnectivityMode changes the mode and dispatches an event', () => {
    const store = useAppStore()
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
    store.setConnectivityMode('online')
    expect(store.connectivityMode).toBe('online')
    expect(dispatchSpy).toHaveBeenCalledOnce()
    const event = dispatchSpy.mock.calls[0]![0] as CustomEvent
    expect(event.type).toBe('sentinel:connectivityModeChanged')
    expect(event.detail).toEqual({ mode: 'online' })
  })

  it('setConnectivityMode is a no-op (no event) when the mode is unchanged', () => {
    const store = useAppStore()
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent')
    store.setConnectivityMode('offgrid') // already 'offgrid'
    expect(dispatchSpy).not.toHaveBeenCalled()
  })

  it('isOnline follows the connectivity mode', () => {
    const store = useAppStore()
    store.setConnectivityMode('online')
    expect(store.isOnline).toBe(true)
    store.setConnectivityMode('offgrid')
    expect(store.isOnline).toBe(false)
  })

  it('setEnabledDomains replaces the enabled domains', () => {
    const store = useAppStore()
    store.setEnabledDomains(['sdr'])
    expect(store.enabledDomains).toEqual(['sdr'])
  })

  it('firstEnabledDomain returns the first enabled domain', () => {
    const store = useAppStore()
    store.setEnabledDomains(['space', 'air'])
    expect(store.firstEnabledDomain()).toBe('space')
  })

  it('firstEnabledDomain falls back to "air" when none are enabled', () => {
    const store = useAppStore()
    store.setEnabledDomains([])
    expect(store.firstEnabledDomain()).toBe('air')
  })

  describe('hydrateNotificationSoundFromDb', () => {
    it('adopts the DB value when it differs from the current state', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ notificationSound: true }) }),
      )
      const store = useAppStore()
      await store.hydrateNotificationSoundFromDb()
      expect(store.notificationSound).toBe(true)
      expect(localStorage.getItem('appNotificationSound')).toBe('1')
    })

    it('leaves state unchanged when the response is not ok', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
      const store = useAppStore()
      await store.hydrateNotificationSoundFromDb()
      expect(store.notificationSound).toBe(false)
    })

    it('leaves state unchanged when the DB value matches the current state', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ notificationSound: false }) }),
      )
      const store = useAppStore()
      const setSpy = vi.spyOn(store, 'setNotificationSound')
      await store.hydrateNotificationSoundFromDb()
      expect(store.notificationSound).toBe(false)
      expect(setSpy).not.toHaveBeenCalled()
    })

    it('swallows fetch errors (offline / transient)', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')))
      const store = useAppStore()
      await expect(store.hydrateNotificationSoundFromDb()).resolves.toBeUndefined()
      expect(store.notificationSound).toBe(false)
    })
  })

  describe('machine name', () => {
    it('setMachineName stores the trimmed name and the label follows it', () => {
      const store = useAppStore()
      store.setMachineName('  Home base ')
      expect(store.machineName).toBe('Home base')
      expect(store.thisMachineLabel).toBe('Home base (This machine)')
    })

    it('cuts a name longer than the limit', () => {
      const store = useAppStore()
      store.setMachineName('x'.repeat(80))
      expect(store.machineName).toBe('x'.repeat(64))
    })

    it.each([undefined, null, 42, { name: 'a' }])(
      'treats a stored value that is not text (%j) as unnamed',
      (value) => {
        const store = useAppStore()
        store.setMachineName('Home')
        store.setMachineName(value)
        expect(store.machineName).toBe('')
        expect(store.thisMachineLabel).toBe('This machine')
      },
    )

    it('hydrateMachineNameFromDb adopts the stored name', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({ ok: true, json: async () => ({ machineName: 'Shed' }) }),
      )
      const store = useAppStore()
      await store.hydrateMachineNameFromDb()
      expect(store.machineName).toBe('Shed')
    })

    it('hydrateMachineNameFromDb leaves the name alone when the settings cannot be read', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }))
      const store = useAppStore()
      store.setMachineName('Home')
      await store.hydrateMachineNameFromDb()
      expect(store.machineName).toBe('Home')
    })
  })
})
