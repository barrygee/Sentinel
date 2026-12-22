import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreGlMap } from 'maplibre-gl'
import {
  addWorldOutlineLayers,
  loadWorldOutline,
  type WorldOutlineGeoJson,
} from '@sentinel/map-kit/natural-earth/worldOutline'
import { useWorldOutline } from './useWorldOutline'

vi.mock('@sentinel/map-kit/natural-earth/worldOutline', () => ({
  addWorldOutlineLayers: vi.fn(),
  loadWorldOutline: vi.fn(),
}))

const OUTLINE: WorldOutlineGeoJson = {
  land: { type: 'FeatureCollection', features: [] },
  borders: { type: 'FeatureCollection', features: [] },
}
const liveMap = {} as MapLibreGlMap

/** Holds the outline's load open, so a test decides when it arrives. */
function deferOutline(): () => Promise<void> {
  let resolveOutline: (outline: WorldOutlineGeoJson) => void = () => {}
  vi.mocked(loadWorldOutline).mockReturnValueOnce(
    new Promise((resolve) => {
      resolveOutline = resolve
    }),
  )
  return async () => {
    resolveOutline(OUTLINE)
    await flushPromises()
  }
}

function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve))
}

describe('useWorldOutline', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadWorldOutline).mockResolvedValue(OUTLINE)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('draws once the style loads, when the outline arrived first', async () => {
    const worldOutline = useWorldOutline(() => liveMap)
    worldOutline.load()
    await flushPromises()
    expect(addWorldOutlineLayers).not.toHaveBeenCalled()
    worldOutline.onStyleLoaded()
    expect(addWorldOutlineLayers).toHaveBeenCalledExactlyOnceWith(liveMap, OUTLINE)
  })

  it('draws once the outline arrives, when the style loaded first', async () => {
    const deliverOutline = deferOutline()
    const worldOutline = useWorldOutline(() => liveMap)
    worldOutline.load()
    worldOutline.onStyleLoaded()
    expect(addWorldOutlineLayers).not.toHaveBeenCalled()
    await deliverOutline()
    expect(addWorldOutlineLayers).toHaveBeenCalledExactlyOnceWith(liveMap, OUTLINE)
  })

  it('waits for the new style when the outline arrives mid style swap', async () => {
    const deliverOutline = deferOutline()
    const worldOutline = useWorldOutline(() => liveMap)
    worldOutline.load()
    worldOutline.onStyleLoaded()
    worldOutline.onStyleReplaced()
    await deliverOutline()
    expect(addWorldOutlineLayers).not.toHaveBeenCalled()
    worldOutline.onStyleLoaded()
    expect(addWorldOutlineLayers).toHaveBeenCalledOnce()
  })

  it('draws again on every later style', async () => {
    const worldOutline = useWorldOutline(() => liveMap)
    worldOutline.load()
    await flushPromises()
    worldOutline.onStyleLoaded()
    worldOutline.onStyleReplaced()
    worldOutline.onStyleLoaded()
    expect(addWorldOutlineLayers).toHaveBeenCalledTimes(2)
  })

  it('leaves a map alone that was released before the outline arrived', async () => {
    const deliverOutline = deferOutline()
    let map: MapLibreGlMap | null = liveMap
    const worldOutline = useWorldOutline(() => map)
    worldOutline.load()
    worldOutline.onStyleLoaded()
    map = null
    await deliverOutline()
    expect(addWorldOutlineLayers).not.toHaveBeenCalled()
  })

  it('warns and draws nothing when the outline cannot be loaded', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const failure = new Error('503')
    vi.mocked(loadWorldOutline).mockRejectedValueOnce(failure)
    const worldOutline = useWorldOutline(() => liveMap)
    worldOutline.load()
    await flushPromises()
    worldOutline.onStyleLoaded()
    expect(warn).toHaveBeenCalledExactlyOnceWith('World outline unavailable:', failure)
    expect(addWorldOutlineLayers).not.toHaveBeenCalled()
  })
})
