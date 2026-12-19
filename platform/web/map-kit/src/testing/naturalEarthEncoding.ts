/**
 * Test helper: builds Natural Earth documents in the packed format
 * `decodeNaturalEarthSet` reads, so specs can describe tiny worlds as plain
 * lon/lat arrays. Shared by map-kit's specs and the Space globe's.
 */

/**
 * Encodes rings the way the Natural Earth files store them: a two-value point
 * count header, then delta-encoded lon/lat pairs times `scale`; in `land`, an
 * empty array ends a polygon.
 */
function encodeRings(rings: number[][], scale: number): string {
  const values: number[] = []
  for (const ring of rings) {
    const count = ring.length / 2
    values.push(count >> 15, count & 0x7fff)
    let lon = 0
    let lat = 0
    for (let index = 0; index < ring.length; index += 2) {
      const nextLon = Math.round(ring[index]! * scale)
      const nextLat = Math.round(ring[index + 1]! * scale)
      values.push(nextLon - lon, nextLat - lat)
      lon = nextLon
      lat = nextLat
    }
  }
  const bytes = new Uint8Array(new Int16Array(values).buffer)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

/** A Natural Earth JSON document holding these land rings and border lines. */
export function encodeNaturalEarth(land: number[][], borders: number[][], scale = 60) {
  return { land: encodeRings(land, scale), bor: encodeRings(borders, scale), scale }
}
