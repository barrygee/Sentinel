/** A point in a projected grid, in metres: [easting, northing]. */
export type ProjectedPoint = readonly [easting: number, northing: number]

/**
 * Turn a straight line in a projected grid into a line the map can draw.
 *
 * A line that is straight in a projection such as UTM or the British National
 * Grid is curved on the Web Mercator map, so joining only its two ends would
 * cut the corner. This samples it at even steps and converts every sample back
 * to longitude and latitude.
 *
 * @param start one end of the line, in the grid's metres
 * @param end the other end
 * @param segmentCount how many straight pieces to draw it in (at least 1)
 * @param toLongitudeLatitude the projection's inverse
 * @returns `segmentCount + 1` positions as [longitude, latitude], ends included
 */
export function densifyProjectedLine(
  start: ProjectedPoint,
  end: ProjectedPoint,
  segmentCount: number,
  toLongitudeLatitude: (easting: number, northing: number) => [number, number],
): [number, number][] {
  const segments = Math.max(1, Math.floor(segmentCount))
  return Array.from({ length: segments + 1 }, (_unused, sampleIndex) => {
    const fraction = sampleIndex / segments
    return toLongitudeLatitude(
      start[0] + (end[0] - start[0]) * fraction,
      start[1] + (end[1] - start[1]) * fraction,
    )
  })
}
