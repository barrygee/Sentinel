import { afterEach, describe, expect, it, vi } from 'vitest'
import { PerspectiveCamera } from 'three'
import { CountryLabelLayer, type ScreenBox } from './countryLabels'
import { latLonToVector } from './geo'
import { GlobeProjector } from './globeProjector'

afterEach(() => {
  vi.unstubAllGlobals()
})

function projectorOver(lat: number, lon: number, distance = 400): GlobeProjector {
  const camera = new PerspectiveCamera(30, 1, 1, 9000)
  latLonToVector(lat, lon, distance - 100, camera.position)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const projector = new GlobeProjector(camera)
  projector.width = 800
  projector.height = 800
  return projector
}

function serveRows(rows: unknown, ok = true): ReturnType<typeof vi.fn> {
  const fetchMock = vi.fn(async () => ({ ok, json: async () => rows }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function loadedLayer(
  rows: unknown,
): Promise<{ layer: CountryLabelLayer; container: HTMLElement }> {
  serveRows(rows)
  const container = document.createElement('div')
  const layer = new CountryLabelLayer(container)
  await layer.load()
  return { layer, container }
}

function label(container: HTMLElement, name: string): HTMLElement {
  return [...container.querySelectorAll<HTMLElement>('.globe-country-label')].find(
    (element) => element.textContent === name,
  )!
}

const isHidden = (element: HTMLElement): boolean =>
  element.classList.contains('globe-overlay--hidden')

describe('CountryLabelLayer', () => {
  it('creates a hidden label for each well-formed row and skips the rest', async () => {
    const { container } = await loadedLayer([['France', 46, 2, 50], ['Bad', '1', 2, 3], 'nonsense'])
    const labels = container.querySelectorAll('.globe-country-label')
    expect(labels).toHaveLength(1)
    expect(isHidden(labels[0] as HTMLElement)).toBe(true)
  })

  it('creates nothing from a document that is not a list', async () => {
    const { container } = await loadedLayer({ rows: [] })
    expect(container.children).toHaveLength(0)
  })

  it('leaves the globe unlabelled when the fetch fails or answers an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const container = document.createElement('div')
    await new CountryLabelLayer(container).load()
    expect(container.children).toHaveLength(0)
    serveRows([['France', 46, 2, 50]], false)
    await new CountryLabelLayer(container).load()
    expect(container.children).toHaveLength(0)
  })

  it('creates nothing when disposed while the list was loading', async () => {
    serveRows([['France', 46, 2, 50]])
    const container = document.createElement('div')
    const layer = new CountryLabelLayer(container)
    const loading = layer.load()
    layer.dispose()
    await loading
    expect(container.children).toHaveLength(0)
  })

  it('creates nothing when disposed while the reply was being read', async () => {
    const container = document.createElement('div')
    const layer = new CountryLabelLayer(container)
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => {
          layer.dispose()
          return [['France', 46, 2, 50]]
        },
      })),
    )
    await layer.load()
    expect(container.children).toHaveLength(0)
  })

  it('shows a big country in view and reserves its box', async () => {
    const { layer, container } = await loadedLayer([['France', 0, 0, 50]])
    const reserved: ScreenBox[] = []
    layer.update(projectorOver(0, 0), 400, reserved)
    const france = label(container, 'France')
    expect(isHidden(france)).toBe(false)
    expect(france.style.transform).toContain('translate(-50%, -50%)')
    expect(reserved).toHaveLength(1)
  })

  it('shows a small country only once the camera comes in close', async () => {
    const { layer, container } = await loadedLayer([['Andorra', 0, 0, 1]])
    layer.update(projectorOver(0, 0), 400, [])
    expect(isHidden(label(container, 'Andorra'))).toBe(true)
    layer.update(projectorOver(0, 0), 200, [])
    expect(isHidden(label(container, 'Andorra'))).toBe(false)
  })

  it('hides labels near the globe’s outline and on the far side', async () => {
    const { layer, container } = await loadedLayer([
      ['Edge', 0, 80, 50],
      ['Far', 0, 180, 50],
    ])
    layer.update(projectorOver(0, 0), 400, [])
    expect(isHidden(label(container, 'Edge'))).toBe(true)
    expect(isHidden(label(container, 'Far'))).toBe(true)
  })

  it('hides a label that projects behind the far plane', async () => {
    const { layer, container } = await loadedLayer([['France', 0, 0, 50]])
    const projector = projectorOver(0, 0)
    vi.spyOn(projector, 'toScreen').mockReturnValue({ x: 400, y: 400, depth: 2 })
    layer.update(projector, 400, [])
    expect(isHidden(label(container, 'France'))).toBe(true)
  })

  it('hides a label that would cover a reserved box or fall off the canvas', async () => {
    const { layer, container } = await loadedLayer([['France', 0, 0, 50]])
    layer.update(projectorOver(0, 0), 400, [[0, 0, 800, 800]])
    expect(isHidden(label(container, 'France'))).toBe(true)
    const narrow = projectorOver(0, 0)
    narrow.width = 10
    layer.update(narrow, 400, [])
    expect(isHidden(label(container, 'France'))).toBe(true)
  })

  it('measures a label once, using its rendered width when it has one', async () => {
    const { layer, container } = await loadedLayer([['France', 0, 0, 50]])
    Object.defineProperty(label(container, 'France'), 'offsetWidth', { value: 120 })
    const reserved: ScreenBox[] = []
    layer.update(projectorOver(0, 0), 400, reserved)
    expect(reserved[0]![2] - reserved[0]![0]).toBeCloseTo(120)
    // A second frame reuses the measurement.
    const again: ScreenBox[] = []
    layer.update(projectorOver(0, 0), 400, again)
    expect(again[0]![2] - again[0]![0]).toBeCloseTo(120)
  })

  it('removes its labels on dispose', async () => {
    const { layer, container } = await loadedLayer([['France', 0, 0, 50]])
    layer.dispose()
    expect(container.children).toHaveLength(0)
  })
})
