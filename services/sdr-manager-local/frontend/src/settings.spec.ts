import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppMode } from '@sentinel/shell-api/types/appMode'

const PASSWORD_ID = 'sdr-manager-local-console-password'
const ALLOWED_SENTINELS_ID = 'sdr-manager-local-private-access'
const HOTSPOT_ID = 'sdr-manager-local-hotspot'
const DEVICES_ID = 'sdr-manager-local-devices'
/** This machine's SDR Manager settings file, which sits under BACKUP. */
const SETTINGS_FILE_ID = 'sdr-manager-local-configuration'

describe('registerSdrManagerLocalSettings', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  async function registered(appMode?: AppMode) {
    const registry = await import('@sentinel/shell-api/shell/settingsRegistry')
    const placement = await import('./utils/settingsPlacement')
    const { registerSdrManagerLocalSettings } = await import('./settings')
    if (appMode === undefined) registerSdrManagerLocalSettings()
    else registerSdrManagerLocalSettings(appMode)
    return { registry, placement }
  }

  /** The registered card with this id. */
  function card(registry: Awaited<ReturnType<typeof registered>>['registry'], id: string) {
    const found = registry.getSettingItems().find((item) => item.id === id)
    if (!found) throw new Error(`no card ${id}`)
    return found
  }

  describe('in the full app', () => {
    it('adds its cards to App Settings, the full app being the default', async () => {
      const { registry } = await registered()

      // The SDR section is still registered, for the radios card's This machine rows.
      expect(registry.getSettingsSections()).toEqual([
        { key: 'sdr', label: 'SDR', order: 50, domain: true },
      ])
      for (const item of registry.getSettingItems()) {
        expect(item).toMatchObject({ section: 'app', sectionLabel: 'App Settings' })
      }
    })

    it('says the same when asked for the full app by name', async () => {
      const { registry } = await registered('full')

      expect(registry.getSettingsSections().map((section) => section.key)).toEqual(['sdr'])
    })

    it('adds its password and allowed Sentinels under ACCESS and its file under BACKUP: no SDR list and no hotspot', async () => {
      const { registry } = await registered()

      expect(registry.getSettingItems().map((item) => [item.id, item.groupLabel])).toEqual([
        [PASSWORD_ID, 'ACCESS'],
        [ALLOWED_SENTINELS_ID, 'ACCESS'],
        [SETTINGS_FILE_ID, 'BACKUP'],
      ])
    })

    it('interleaves with core’s cards by position, whichever registers first', async () => {
      const registry = await import('@sentinel/shell-api/shell/settingsRegistry')
      const { APP_SETTINGS_POSITIONS } =
        await import('@sentinel/shell-api/shell/appSettingsSection')
      const { registerSdrManagerLocalSettings } = await import('./settings')
      registerSdrManagerLocalSettings()
      // App Settings' own cards register later (the shell boots after this remote
      // in no fixed order): Location at the default position, Secure Connection
      // (id 'https') inside ACCESS, Export All at the head of BACKUP.
      registry.registerSettingItems(
        [
          ['location', undefined],
          ['https', APP_SETTINGS_POSITIONS.secureConnection],
          ['export-all', APP_SETTINGS_POSITIONS.backup],
        ].map(([id, position]) => ({
          section: 'app',
          sectionLabel: 'App Settings',
          id: id as string,
          label: id as string,
          desc: '',
          control: { component: {} },
          ...(position === undefined ? {} : { position: position as number }),
        })),
      )

      expect(registry.getSettingItems().map((item) => item.id)).toEqual([
        'location',
        PASSWORD_ID,
        ALLOWED_SENTINELS_ID,
        'https',
        'export-all',
        SETTINGS_FILE_ID,
      ])
    })

    it('accepts the identical SDR section the SDR section registered first', async () => {
      const registry = await import('@sentinel/shell-api/shell/settingsRegistry')
      const { SDR_SETTINGS_SECTION } = await import('@sentinel/shell-api/shell/sdrSettingsSection')
      const { registerSdrManagerLocalSettings } = await import('./settings')
      registry.registerSettingsSection({ ...SDR_SETTINGS_SECTION })

      expect(() => registerSdrManagerLocalSettings()).not.toThrow()
      expect(registry.getSettingsSections()).toHaveLength(1)
    })

    it('signs in on the password card, and says Location is on another page', async () => {
      const { registry, placement } = await registered()

      expect(card(registry, PASSWORD_ID).control.props).toEqual({ signInHere: true })
      expect(placement.getSignInPlace()).toBe('SDR Manager Password')
      expect(placement.isLocationOnSamePage()).toBe(false)
    })

    it('leaves the hotspot out of the settings file’s description', async () => {
      const { registry } = await registered()

      expect(card(registry, SETTINGS_FILE_ID).desc).not.toContain('hotspot')
    })
  })

  describe('in SDR Manager-only mode', () => {
    it('puts every card on that mode’s one page, Settings › SDR Manager', async () => {
      const { registry } = await registered('sdr-manager-local-only')

      expect(registry.getSettingsSections()).toEqual([
        { key: 'sdr-manager', label: 'SDR Manager', order: 15, domain: false },
      ])
      for (const item of registry.getSettingItems()) {
        expect(item).toMatchObject({ section: 'sdr-manager', sectionLabel: 'SDR Manager' })
      }
    })

    it('lists its SDRs first, under DEVICES, then ACCESS with the hotspot last, then BACKUP', async () => {
      const { registry } = await registered('sdr-manager-local-only')

      expect(registry.getSettingItems().map((item) => [item.id, item.groupLabel])).toEqual([
        [DEVICES_ID, 'DEVICES'],
        [PASSWORD_ID, 'ACCESS'],
        [ALLOWED_SENTINELS_ID, 'ACCESS'],
        [HOTSPOT_ID, 'ACCESS'],
        [SETTINGS_FILE_ID, 'BACKUP'],
      ])
    })

    it('wires its SDRs card to the SDR list, staged for APPLY CHANGES', async () => {
      const { registry } = await registered('sdr-manager-local-only')
      const devices = card(registry, DEVICES_ID)
      const { default: LocalDevicesControl } =
        await import('./components/devices/LocalDevicesControl.vue')

      expect(devices.label).toBe('SDRs on This Machine')
      expect(devices.control).toEqual({
        component: LocalDevicesControl,
        emits: ['stage'],
        layout: 'full',
        naturalHeight: true,
      })
      expect(devices.control.collapsible).toBeUndefined()
    })

    it('leaves the SDRs card without a description', async () => {
      const { registry } = await registered('sdr-manager-local-only')

      expect(card(registry, DEVICES_ID).desc).toBe('')
    })

    it('signs in on the SDR list, so the password card points there, and Location shares the page', async () => {
      const { registry, placement } = await registered('sdr-manager-local-only')

      expect(card(registry, PASSWORD_ID).control.props).toEqual({ signInHere: false })
      expect(placement.getSignInPlace()).toBe('SDRs on This Machine')
      expect(placement.isLocationOnSamePage()).toBe(true)
    })

    it('wires the hotspot to its control, full width and folded', async () => {
      const { registry } = await registered('sdr-manager-local-only')
      const { default: HotspotControl } = await import('./components/hotspot/HotspotControl.vue')

      expect(card(registry, HOTSPOT_ID).control).toEqual({
        component: HotspotControl,
        layout: 'full',
        naturalHeight: true,
        collapsible: {},
      })
    })

    it('names the hotspot in the settings file’s description', async () => {
      const { registry } = await registered('sdr-manager-local-only')

      expect(card(registry, SETTINGS_FILE_ID).desc).toContain('hotspot')
    })
  })

  it('wires each card to its control component and layout', async () => {
    const { registry } = await registered()
    const { default: ConsolePasswordControl } =
      await import('./components/auth/ConsolePasswordControl.vue')
    const { default: PrivateAccessControl } =
      await import('./components/privateAccess/PrivateAccessControl.vue')
    const { default: ConfigTransferControl } =
      await import('./components/config/ConfigTransferControl.vue')

    expect(card(registry, PASSWORD_ID).control).toMatchObject({
      component: ConsolePasswordControl,
      layout: 'half',
    })
    expect(card(registry, ALLOWED_SENTINELS_ID).control).toMatchObject({
      component: PrivateAccessControl,
      layout: 'half',
    })
    expect(card(registry, SETTINGS_FILE_ID).control).toMatchObject({
      component: ConfigTransferControl,
      emits: ['stage'],
      layout: 'half',
    })
  })

  it('names the cards by what they are for', async () => {
    const { registry } = await registered()

    expect(registry.getSettingItems().map((item) => item.label)).toEqual([
      'SDR Manager Password',
      'Allowed Sentinels',
      'SDR Manager Settings File',
    ])
  })

  it('folds every card in App Settings', async () => {
    const { registry } = await registered()

    expect(registry.getSettingItems().every((item) => item.control.collapsible !== undefined)).toBe(
      true,
    )
  })

  it('folds every card the same way: none opens itself or sums itself up', async () => {
    const { registry } = await registered('sdr-manager-local-only')

    for (const id of [PASSWORD_ID, ALLOWED_SENTINELS_ID, HOTSPOT_ID]) {
      expect(card(registry, id).control.collapsible).toEqual({})
    }
  })

  it('mounts the settings file only once its card opens: its editor is Monaco', async () => {
    const { registry } = await registered()

    expect(card(registry, SETTINGS_FILE_ID).control.collapsible).toEqual({ lazy: true })
  })

  it('links to no guide: the cards explain themselves', async () => {
    const { registry } = await registered()

    expect(registry.getSettingItems().every((item) => item.docPath === undefined)).toBe(true)
  })
})
