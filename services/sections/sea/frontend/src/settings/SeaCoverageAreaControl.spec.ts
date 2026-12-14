import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { axe } from 'jest-axe'
import SeaCoverageAreaControl from './SeaCoverageAreaControl.vue'
import { useSeaStore, type SeaFeedInfo, type SeaFeedLimits } from '../stores/sea'

vi.mock('@sentinel/shell-api/services/settingsApi', () => ({
  put: vi.fn(),
  getNamespace: vi.fn(),
  del: vi.fn(),
  getAll: vi.fn(),
}))
vi.mock('../services/seaApi', () => ({ getFeedStatus: vi.fn() }))
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import * as seaApi from '../services/seaApi'

const EDGE = { south: 0, west: 1, north: 2, east: 3 } as const

/** A stored single box, in the setting's `[[[s, w], [n, e]]]` shape. */
function storedBox(south: number, west: number, north: number, east: number) {
  return {
    aisBoundingBoxes: [
      [
        [south, west],
        [north, east],
      ],
    ],
  }
}

/** A feed status as GET /api/sea/status reports it, with the given caps. */
function feedWith(limits: SeaFeedLimits | null, mode: SeaFeedInfo['mode'] = 'online'): SeaFeedInfo {
  return {
    status: 'live',
    mode,
    error: null,
    source: 'Open Waters',
    lastMessageAt: null,
    silentForMs: null,
    reconnectAttempt: 0,
    nextAttemptAt: null,
    newestPositionAt: null,
    vesselCount: 0,
    anonymous: true,
    role: 'anonymous',
    limits,
  }
}

async function mountControl() {
  const wrapper = mount(SeaCoverageAreaControl, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

function inputs(wrapper: ReturnType<typeof mount>) {
  return wrapper.findAll('input')
}

function values(wrapper: ReturnType<typeof mount>): string[] {
  return inputs(wrapper).map((field) => (field.element as HTMLInputElement).value)
}

function status(wrapper: ReturnType<typeof mount>): string {
  return wrapper.find('.settings-location-status').text()
}

function radio(wrapper: ReturnType<typeof mount>, label: string) {
  return wrapper.findAll('[role="radio"]').find((option) => option.text() === label)!
}

async function runLastStaged(wrapper: ReturnType<typeof mount>): Promise<void> {
  const staged = wrapper.emitted('stage')!
  await (staged.at(-1)![0] as () => Promise<unknown> | void)()
}

async function fillBox(wrapper: ReturnType<typeof mount>, edges: [string, string, string, string]) {
  for (const [index, value] of edges.entries()) await inputs(wrapper)[index]!.setValue(value)
}

describe('SeaCoverageAreaControl', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.mocked(settingsApi.getNamespace).mockResolvedValue(null)
    vi.mocked(settingsApi.put).mockResolvedValue(undefined)
    vi.mocked(seaApi.getFeedStatus).mockResolvedValue(null)
  })

  describe('around my location (the default)', () => {
    it('is chosen when nothing is stored, with no edge fields and no world box', async () => {
      const wrapper = await mountControl()
      expect(wrapper.find('[role="radiogroup"]').attributes('aria-label')).toBe('Coverage area')
      expect(radio(wrapper, 'AROUND MY LOCATION').attributes('aria-checked')).toBe('true')
      expect(radio(wrapper, 'CUSTOM BOX').attributes('aria-checked')).toBe('false')
      expect(inputs(wrapper)).toHaveLength(0)
      expect(wrapper.text()).not.toMatch(/worldwide/i)
      expect(wrapper.text()).not.toContain('USE CURRENT MAP VIEW')
      wrapper.unmount()
    })

    it('describes a 10° box until Open Waters reports the tier', async () => {
      const wrapper = await mountControl()
      expect(status(wrapper)).toBe(
        "A 10°×10° box centred on this machine's location, until Open Waters reports your tier.",
      )
      wrapper.unmount()
    })

    it.each([
      [100, '10'],
      [400, '20'],
      // The backend never builds more than 20° even on a bigger cap.
      [2500, '20'],
      [50, '7.1'],
    ])('sizes the box to the square root of a %i sq° cap', async (area, side) => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area, mmsis: 10 }))
      const wrapper = await mountControl()
      expect(status(wrapper)).toBe(
        `A ${side}°×${side}° box centred on this machine's location, the largest your Open Waters tier allows.`,
      )
      wrapper.unmount()
    })

    it('uses the largest default box on a tier with no area cap', async () => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: null, mmsis: null }))
      const wrapper = await mountControl()
      expect(status(wrapper)).toContain('A 20°×20° box')
      wrapper.unmount()
    })

    it.each([
      ['the backend is unreachable', null],
      ['the feed is off grid', feedWith({ area: 100, mmsis: 10 }, 'offgrid')],
      ['no welcome frame has arrived', feedWith(null)],
    ])('treats the cap as unknown when %s', async (_reason, feed) => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feed)
      const wrapper = await mountControl()
      expect(status(wrapper)).toContain('until Open Waters reports your tier')
      wrapper.unmount()
    })

    it('re-reads the cap when the Settings panel closes, as a new token changes the tier', async () => {
      const wrapper = await mountControl()
      expect(status(wrapper)).toContain('10°×10°')
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 400, mmsis: 50 }))
      document.dispatchEvent(new CustomEvent('settings-panel-closed'))
      await flushPromises()
      expect(status(wrapper)).toContain('20°×20°')
      wrapper.unmount()
    })

    it('stages null when chosen, so the backend builds the box', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(50, -2, 55, 3))
      const wrapper = await mountControl()
      await radio(wrapper, 'AROUND MY LOCATION').trigger('click')
      expect(inputs(wrapper)).toHaveLength(0)
      await runLastStaged(wrapper)
      expect(settingsApi.put).toHaveBeenLastCalledWith('sea', 'aisBoundingBoxes', null)
      wrapper.unmount()
    })

    it('clears a custom-box error when chosen', async () => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 100, mmsis: 10 }))
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(-90, -180, 90, 180))
      const wrapper = await mountControl()
      expect(wrapper.find('[role="alert"]').exists()).toBe(true)
      await radio(wrapper, 'AROUND MY LOCATION').trigger('click')
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      wrapper.unmount()
    })
  })

  describe('custom box', () => {
    it('loads a stored box into four labelled fields and describes it', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(48.5, -6, 61, -1.5))
      const wrapper = await mountControl()
      expect(radio(wrapper, 'CUSTOM BOX').attributes('aria-checked')).toBe('true')
      expect(values(wrapper)).toEqual(['48.5', '-6', '61', '-1.5'])
      expect(wrapper.findAll('label').map((label) => label.text())).toEqual([
        'SOUTH',
        'WEST',
        'NORTH',
        'EAST',
      ])
      // No WORLD placeholders any more.
      expect(inputs(wrapper).every((field) => field.attributes('placeholder') === undefined)).toBe(
        true,
      )
      expect(status(wrapper)).toBe('48.5°N – 61.0°N, 6.0°W – 1.5°W · 56 sq°')
      wrapper.unmount()
    })

    it('names southern and eastern hemispheres correctly', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(-40, 10, -10, 20))
      const wrapper = await mountControl()
      expect(status(wrapper)).toContain('40.0°S – 10.0°S, 10.0°E – 20.0°E')
      wrapper.unmount()
    })

    it.each([
      [{ area: 400, mmsis: 50 }, '56 sq° of 400 sq° allowed'],
      [{ area: null, mmsis: null }, '56 sq°, no cap on your tier'],
    ])('shows the area against the cap %j', async (limits, text) => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith(limits))
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(48.5, -6, 61, -1.5))
      const wrapper = await mountControl()
      expect(status(wrapper)).toContain(text)
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      wrapper.unmount()
    })

    it('gives a small area to one decimal and a large one with thousands separators', async () => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 2500, mmsis: 2000 }))
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(50, 0, 51.5, 1.5))
      const wrapper = await mountControl()
      expect(status(wrapper)).toContain('2.3 sq° of 2,500 sq° allowed')
      wrapper.unmount()
    })

    it('measures a box across the 180° meridian through it, and says it is sent as two', async () => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 400, mmsis: 50 }))
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(30, 170, 40, -175))
      const wrapper = await mountControl()
      // 10° tall × 15° wide (170°E → 180° → 175°W), not 345° wide.
      expect(status(wrapper)).toBe(
        '30.0°N – 40.0°N, 170.0°E – 175.0°W · 150 sq° of 400 sq° allowed · crosses the 180° meridian, so it is sent as two boxes',
      )
      wrapper.unmount()
    })

    it('re-reads the stored value when the config file is edited, staging nothing', async () => {
      const wrapper = await mountControl()
      expect(inputs(wrapper)).toHaveLength(0)
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(48.5, -6, 61, -1.5))
      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()
      expect(values(wrapper)).toEqual(['48.5', '-6', '61', '-1.5'])
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aisBoundingBoxes: null })
      document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
      await flushPromises()
      expect(radio(wrapper, 'AROUND MY LOCATION').attributes('aria-checked')).toBe('true')
      expect(wrapper.emitted('stage')).toBeUndefined()
      wrapper.unmount()
    })

    it.each([
      ['not a list', 'world'],
      ['an empty list', []],
      ['a box with one corner', [[[1, 2]]]],
      [
        'a corner with three numbers',
        [
          [
            [1, 2, 3],
            [4, 5],
          ],
        ],
      ],
      [
        'a non-numeric edge',
        [
          [
            ['1', 2],
            [4, 5],
          ],
        ],
      ],
      [
        'a non-finite edge',
        [
          [
            [Number.NaN, 2],
            [4, 5],
          ],
        ],
      ],
    ])('treats a malformed stored value (%s) as around my location', async (_shape, value) => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue({ aisBoundingBoxes: value })
      const wrapper = await mountControl()
      expect(radio(wrapper, 'AROUND MY LOCATION').attributes('aria-checked')).toBe('true')
      wrapper.unmount()
    })

    it('starts empty with guidance, and stages nothing over the stored value until a box is typed', async () => {
      const wrapper = await mountControl()
      await radio(wrapper, 'CUSTOM BOX').trigger('click')
      expect(values(wrapper)).toEqual(['', '', '', ''])
      expect(status(wrapper)).toBe('Decimal degrees. South and west first, then north and east.')
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      await runLastStaged(wrapper)
      expect(settingsApi.put).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('stages the box again when switched back to it', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(50, -2, 55, 3))
      const wrapper = await mountControl()
      await radio(wrapper, 'AROUND MY LOCATION').trigger('click')
      await radio(wrapper, 'CUSTOM BOX').trigger('click')
      expect(values(wrapper)).toEqual(['50', '-2', '55', '3'])
      await runLastStaged(wrapper)
      expect(settingsApi.put).toHaveBeenLastCalledWith('sea', 'aisBoundingBoxes', [
        [
          [50, -2],
          [55, 3],
        ],
      ])
      wrapper.unmount()
    })

    it('stages a valid typed box as one bounding box', async () => {
      const wrapper = await mountControl()
      await radio(wrapper, 'CUSTOM BOX').trigger('click')
      await fillBox(wrapper, ['-10.5', '-5', '-2', '3'])
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(status(wrapper)).toContain('10.5°S – 2.0°S')
      await runLastStaged(wrapper)
      expect(settingsApi.put).toHaveBeenLastCalledWith('sea', 'aisBoundingBoxes', [
        [
          [-10.5, -5],
          [-2, 3],
        ],
      ])
      wrapper.unmount()
    })

    it.each([
      ['', 'All four edges are needed, in decimal degrees.'],
      ['abc', 'All four edges are needed, in decimal degrees.'],
      ['95', 'Latitudes must be between -90 and 90.'],
    ])('refuses a north edge of %j and stages nothing to write', async (value, message) => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(50, -2, 55, 3))
      const wrapper = await mountControl()
      await inputs(wrapper)[EDGE.north]!.setValue(value)
      expect(wrapper.find('[role="alert"]').text()).toBe(message)
      expect(inputs(wrapper)[EDGE.north]!.attributes('aria-invalid')).toBe('true')
      // The staged entry replaces the last valid one, and writes nothing.
      await runLastStaged(wrapper)
      expect(settingsApi.put).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('refuses longitudes out of range and a south above north', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(50, -2, 55, 3))
      const wrapper = await mountControl()
      await inputs(wrapper)[EDGE.east]!.setValue('181')
      expect(wrapper.find('[role="alert"]').text()).toBe('Longitudes must be between -180 and 180.')
      await inputs(wrapper)[EDGE.east]!.setValue('3')
      await inputs(wrapper)[EDGE.south]!.setValue('-95')
      expect(wrapper.find('[role="alert"]').text()).toBe('Latitudes must be between -90 and 90.')
      await inputs(wrapper)[EDGE.south]!.setValue('60')
      expect(wrapper.find('[role="alert"]').text()).toBe('South must not be north of north.')
      wrapper.unmount()
    })

    it('refuses a box over the tier cap, ties the error to every edge, and stages nothing', async () => {
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 100, mmsis: 10 }))
      const wrapper = await mountControl()
      await radio(wrapper, 'CUSTOM BOX').trigger('click')
      await fillBox(wrapper, ['49', '-8', '61', '2'])
      const alert = wrapper.find('[role="alert"]')
      expect(alert.text()).toBe(
        'This box is 120 sq°, but your Open Waters tier allows 100 sq°. Make it smaller, choose Around my location, or add a token.',
      )
      const alertId = alert.attributes('id')
      expect(alertId).toBeTruthy()
      for (const field of inputs(wrapper)) {
        expect(field.attributes('aria-describedby')).toBe(alertId)
        expect(field.attributes('aria-invalid')).toBe('true')
      }
      await runLastStaged(wrapper)
      expect(settingsApi.put).not.toHaveBeenCalled()

      // Shrinking it to the cap clears the error and the description link.
      await inputs(wrapper)[EDGE.north]!.setValue('59')
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(inputs(wrapper)[EDGE.north]!.attributes('aria-describedby')).toBeUndefined()
      wrapper.unmount()
    })

    it('does not refuse a large box while the cap is unknown: Open Waters decides', async () => {
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(-90, -180, 90, 180))
      const wrapper = await mountControl()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(status(wrapper)).toContain('64,800 sq°')
      wrapper.unmount()
    })

    it('checks a stored box against a cap that arrives after it', async () => {
      let resolveFeed: (feed: SeaFeedInfo) => void = () => undefined
      vi.mocked(seaApi.getFeedStatus).mockReturnValue(
        new Promise((resolve) => {
          resolveFeed = resolve
        }),
      )
      vi.mocked(settingsApi.getNamespace).mockResolvedValue(storedBox(-90, -180, 90, 180))
      const wrapper = await mountControl()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      resolveFeed(feedWith({ area: 100, mmsis: 10 }))
      await flushPromises()
      expect(wrapper.find('[role="alert"]').text()).toContain('This box is 64,800 sq°')
      wrapper.unmount()
    })

    it('leaves an unfinished box alone when the cap arrives', async () => {
      const wrapper = await mountControl()
      await radio(wrapper, 'CUSTOM BOX').trigger('click')
      vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 100, mmsis: 10 }))
      document.dispatchEvent(new CustomEvent('settings-panel-closed'))
      await flushPromises()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      wrapper.unmount()
    })

    it('USE CURRENT MAP VIEW takes the map viewport, and is disabled without one', async () => {
      const wrapper = await mountControl()
      await radio(wrapper, 'CUSTOM BOX').trigger('click')
      const useView = wrapper
        .findAll('button')
        .find((button) => button.text() === 'USE CURRENT MAP VIEW')!
      expect(useView.attributes('disabled')).toBeDefined()
      useSeaStore().setViewportBbox([50.123456, -1.98765, 52.5, 2.25])
      await flushPromises()
      expect(useView.attributes('disabled')).toBeUndefined()
      await useView.trigger('click')
      expect(values(wrapper)).toEqual(['50.12', '-1.99', '52.50', '2.25'])
      await runLastStaged(wrapper)
      expect(settingsApi.put).toHaveBeenLastCalledWith('sea', 'aisBoundingBoxes', [
        [
          [50.12, -1.99],
          [52.5, 2.25],
        ],
      ])
      wrapper.unmount()
    })
  })

  it('has no accessibility violations in either mode, or with an error showing', async () => {
    vi.mocked(seaApi.getFeedStatus).mockResolvedValue(feedWith({ area: 100, mmsis: 10 }))
    const wrapper = await mountControl()
    expect(await axe(wrapper.element)).toHaveNoViolations()
    await radio(wrapper, 'CUSTOM BOX').trigger('click')
    await fillBox(wrapper, ['49', '-8', '61', '2'])
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(await axe(wrapper.element)).toHaveNoViolations()
    wrapper.unmount()
  })
})
