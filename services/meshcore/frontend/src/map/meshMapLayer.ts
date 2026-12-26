import type { GeoJSONSource, LayerSpecification, Map } from 'maplibre-gl'
import type { MeshPalette } from './meshPalette'

/** What the mesh's map layers share: their sources and layers, and showing them or not. */
export abstract class MeshMapLayer {
  private shown = true

  constructor(protected readonly map: Map) {}

  /** The ids of its GeoJSON sources. */
  protected abstract readonly sourceIds: readonly string[]

  /** Its map layers in `palette`, bottom to top. */
  protected abstract buildLayers(palette: MeshPalette): LayerSpecification[]

  /** Its map layers' ids, once drawn. */
  private layerIds: string[] = []

  /** (Re)build the sources and layers. Run after every style load, which drops them. */
  draw(palette: MeshPalette): void {
    this.removeFromMap()
    for (const sourceId of this.sourceIds) {
      this.map.addSource(sourceId, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })
    }
    for (const layer of this.buildLayers(palette)) {
      this.map.addLayer(layer)
      this.layerIds.push(layer.id)
    }
    this.applyVisibility()
  }

  setVisible(visible: boolean): void {
    this.shown = visible
    this.applyVisibility()
  }

  protected get isShown(): boolean {
    return this.shown
  }

  protected setFeatures(sourceId: string, features: GeoJSON.Feature[]): void {
    const source = this.map.getSource<GeoJSONSource>(sourceId)
    source?.setData({ type: 'FeatureCollection', features })
  }

  private applyVisibility(): void {
    for (const layerId of this.layerIds) {
      if (!this.map.getLayer(layerId)) continue
      this.map.setLayoutProperty(layerId, 'visibility', this.shown ? 'visible' : 'none')
    }
  }

  private removeFromMap(): void {
    for (const layerId of this.layerIds) {
      if (this.map.getLayer(layerId)) this.map.removeLayer(layerId)
    }
    this.layerIds = []
    for (const sourceId of this.sourceIds) {
      if (this.map.getSource(sourceId)) this.map.removeSource(sourceId)
    }
  }
}
