import { SentinelControlBase } from '@sentinel/map-kit/sentinel-control-base/SentinelControlBase'
import type { BasemapStore } from '@sentinel/shell-api/stores/basemap'
import { applyBasemapLayerVisibility } from '@sentinel/map-kit/utils/basemapLayers'

/**
 * Toggles the base map's place-name labels. Shared by every domain map — the
 * visibility it reads and writes lives on the cross-domain basemap store, so
 * the choice follows the operator from Air to Comms to Space.
 */
export class NamesToggleControl extends SentinelControlBase {
  namesVisible: boolean
  private _basemapStore: BasemapStore

  constructor(basemapStore: BasemapStore) {
    super()
    this._basemapStore = basemapStore
    this.namesVisible = basemapStore.layers.names
  }

  get buttonLabel(): string {
    return 'N'
  }
  get buttonTitle(): string {
    return 'Toggle city names'
  }

  protected onInit(): void {
    this.setButtonActive(this.namesVisible)
    if (this.map.isStyleLoaded()) {
      this.applyVisibility()
    } else {
      this.map.once('style.load', () => this.applyVisibility())
    }
  }

  protected handleClick(): void {
    this.namesVisible = !this.namesVisible
    this.applyVisibility()
    this._basemapStore.setLayer('names', this.namesVisible)
  }

  /**
   * Adopt a visibility decided elsewhere — Settings > Map Layers, or the same
   * layer being toggled on another domain's map. Unlike `handleClick` this does
   * not write back to the store: the store is where the value came from.
   */
  setVisible(visible: boolean): void {
    if (this.namesVisible === visible) return
    this.namesVisible = visible
    this.applyVisibility()
  }

  /** Push the current visibility onto the style. Public because a map that
   *  swaps its style (online↔offline) must re-apply it after the reload. */
  applyVisibility(): void {
    applyBasemapLayerVisibility(this.map, 'names', this.namesVisible)
    this.setButtonActive(this.namesVisible)
  }
}
