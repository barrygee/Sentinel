import type { Map } from 'maplibre-gl'
import { onScopeDispose } from 'vue'
import type { MapEdges } from '@sentinel/meshcore/map/mapFraming'
import { useMeshStore } from '@sentinel/meshcore/stores/meshStore'

/** The shell hides the sidebar on this event (App.vue). */
const HIDE_SIDEBAR_EVENT = 'sentinel:hide-sidebar'
/** From this width the sidebar sits beside the map; below it, over all of it. */
const SIDEBAR_BESIDE_MAP = '(min-width: 769px)'

const RAIL_WIDTH_PX = 44
/** The sidebar's own rail and its open panel. */
const OPEN_SIDEBAR_WIDTH_PX = 430
/** The nav above the map, and the footer with the mesh's status strip below it. */
const TOP_COVER_PX = 60
const BOTTOM_COVER_PX = 110

/** What covers each edge of the COMMS map, so a replayed route is framed clear of it. */
export function commsMapCoveredEdges(): MapEdges {
  const isSidebarBeside =
    matchMedia(SIDEBAR_BESIDE_MAP).matches && document.body.hasAttribute('data-sidebar-open')
  return {
    top: TOP_COVER_PX,
    right: RAIL_WIDTH_PX,
    bottom: BOTTOM_COVER_PX,
    left: isSidebarBeside ? OPEN_SIDEBAR_WIDTH_PX : 0,
  }
}

/**
 * On a phone the sidebar covers the map, so what the mesh log asks to be shown
 * there couldn't be seen: hide the sidebar, and move focus to the map with it.
 */
export function useMeshMapReveal(currentMap: () => Map | null): void {
  const stopListening = useMeshStore().onMapRequest(() => {
    if (matchMedia(SIDEBAR_BESIDE_MAP).matches) return
    document.dispatchEvent(new CustomEvent(HIDE_SIDEBAR_EVENT))
    currentMap()?.getCanvas().focus()
  })
  onScopeDispose(stopListening)
}
