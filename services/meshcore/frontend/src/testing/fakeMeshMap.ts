import type { LayerSpecification, Map as MapLibreMap } from 'maplibre-gl'
import { vi } from 'vitest'

type LayerHandler = (event: { features?: { properties: Record<string, unknown> }[] }) => void

/** The parts of a MapLibre map the mesh draws on, keeping what it is given. */
export class FakeMeshMap {
  readonly sources = new Map<string, GeoJSON.FeatureCollection>()
  readonly layers = new Map<string, LayerSpecification>()
  readonly visibility = new Map<string, unknown>()
  readonly images = new Map<string, unknown>()
  readonly filters = new Map<string, unknown>()
  private readonly handlers = new Map<string, LayerHandler>()

  readonly addSource = vi.fn((id: string, source: { data: GeoJSON.FeatureCollection }) => {
    // MapLibre refuses a second source of the same name.
    if (this.sources.has(id)) throw new Error(`Source ${id} already exists`)
    this.sources.set(id, source.data)
  })
  readonly getSource = (id: string) =>
    this.sources.has(id)
      ? { setData: (collection: GeoJSON.FeatureCollection) => this.sources.set(id, collection) }
      : undefined
  readonly removeSource = (id: string) => this.sources.delete(id)
  readonly addLayer = (layer: LayerSpecification) => {
    if (this.layers.has(layer.id)) throw new Error(`Layer ${layer.id} already exists`)
    this.layers.set(layer.id, layer)
  }
  readonly getLayer = (id: string) => this.layers.get(id)
  readonly removeLayer = (id: string) => this.layers.delete(id)
  readonly setLayoutProperty = (id: string, property: string, value: unknown) => {
    if (!this.layers.has(id)) throw new Error(`No layer ${id}`)
    if (property === 'visibility') this.visibility.set(id, value)
  }
  readonly setFilter = vi.fn((id: string, filter: unknown) => this.filters.set(id, filter))
  readonly hasImage = (id: string) => this.images.has(id)
  readonly removeImage = (id: string) => this.images.delete(id)
  readonly addImage = vi.fn((id: string, image: unknown, _options?: { pixelRatio: number }) => {
    if (this.images.has(id)) throw new Error(`Image ${id} already exists`)
    this.images.set(id, image)
  })
  readonly on = (type: string, layerId: string, handler: LayerHandler) =>
    this.handlers.set(`${type} ${layerId}`, handler)
  readonly off = (type: string, layerId: string, handler: LayerHandler) => {
    if (this.handlers.get(`${type} ${layerId}`) === handler) {
      this.handlers.delete(`${type} ${layerId}`)
    }
  }

  // A 400 by 300 view, where a place's coordinates are its pixels.
  readonly getContainer = () => ({ clientWidth: 400, clientHeight: 300 })
  readonly project = ([x, y]: [number, number]) => ({ x, y })
  readonly getZoom = () => 5
  readonly fitBounds = vi.fn()
  readonly easeTo = vi.fn()
  readonly isMoving = () => this.fitBounds.mock.calls.length > 0
  private onMoveEnd: (() => void) | undefined
  readonly once = (_type: 'moveend', listener: () => void) => {
    this.onMoveEnd = listener
  }

  /** Arrive where `fitBounds` was moving to. */
  endMove(): void {
    this.onMoveEnd?.()
  }

  /** What a new style does: every source, layer and image goes. */
  loadNewStyle(): void {
    this.sources.clear()
    this.layers.clear()
    this.images.clear()
    this.visibility.clear()
  }

  /** Point at a layer's features, as MapLibre reports it. */
  fire(type: string, layerId: string, event: Parameters<LayerHandler>[0] = {}): void {
    this.handlers.get(`${type} ${layerId}`)?.(event)
  }

  featuresOf(sourceId: string): GeoJSON.Feature[] {
    return this.sources.get(sourceId)?.features ?? []
  }

  get asMap(): MapLibreMap {
    return this as unknown as MapLibreMap
  }
}
