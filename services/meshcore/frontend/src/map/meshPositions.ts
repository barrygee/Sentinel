/** A place on the map as [longitude, latitude]. */
export type MeshPosition = [longitude: number, latitude: number]

/** Where a node or route stop is, or null when that isn't known. */
export function nodePosition(
  place: { latitude: number | null; longitude: number | null } | undefined,
): MeshPosition | null {
  if (!place || place.latitude === null || place.longitude === null) return null
  return [place.longitude, place.latitude]
}
