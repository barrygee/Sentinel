import type { Map } from 'maplibre-gl'
import type { MeshPosition } from './meshPositions'

/** A width (px) along each edge of the map. */
export interface MapEdges {
  top: number
  right: number
  bottom: number
  left: number
}

/** The zoom a single place is shown at, unless the map is already closer. */
const PLACE_ZOOM = 11
/** The closest a route is framed: two nodes on one hill shouldn't fill the map. */
const ROUTE_MAX_ZOOM = 12

/** Whether every place is on screen, clear of what covers the map's edges. */
function areInView(
  map: Map,
  places: readonly MeshPosition[],
  { top, right, bottom, left }: MapEdges,
): boolean {
  const { clientWidth, clientHeight } = map.getContainer()
  return places.every((place) => {
    const { x, y } = map.project(place)
    return x >= left && x <= clientWidth - right && y >= top && y <= clientHeight - bottom
  })
}

/**
 * Move the map so every place can be seen, then call `onFramed`: at once when
 * nothing has to move. `padding` is what covers each edge of the map.
 */
export function framePlaces(
  map: Map,
  places: readonly MeshPosition[],
  padding: MapEdges,
  onFramed: () => void,
): void {
  if (areInView(map, places, padding)) {
    onFramed()
    return
  }
  const longitudes = places.map(([longitude]) => longitude)
  const latitudes = places.map(([, latitude]) => latitude)
  map.fitBounds(
    [
      [Math.min(...longitudes), Math.min(...latitudes)],
      [Math.max(...longitudes), Math.max(...latitudes)],
    ],
    { padding, maxZoom: ROUTE_MAX_ZOOM },
  )
  // `fitBounds` gives up without moving when the padding leaves no room.
  if (map.isMoving()) void map.once('moveend', onFramed)
  else onFramed()
}

/** Bring one place to the middle of what can be seen of the map. */
export function centreOnPlace(map: Map, place: MeshPosition, padding: MapEdges): void {
  map.easeTo({
    center: place,
    zoom: Math.max(map.getZoom(), PLACE_ZOOM),
    // An offset rather than padding, which the map would go on applying afterwards.
    offset: [(padding.left - padding.right) / 2, (padding.top - padding.bottom) / 2],
  })
}
