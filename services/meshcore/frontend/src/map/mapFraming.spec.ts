import { describe, expect, it, vi } from 'vitest'
import type { Map } from 'maplibre-gl'
import { centreOnPlace, framePlaces, type MapEdges } from './mapFraming'
import type { MeshPosition } from './meshPositions'

/**
 * Bringing a route or a node into view. What matters: the map only moves when
 * something can't be seen, and a replay always starts, once it has moved.
 */

const PADDING: MapEdges = { top: 10, right: 20, bottom: 30, left: 40 }

/** A 400 by 300 map where a place's coordinates are its pixels. */
function fakeMap({ canMove = true, zoom = 5 } = {}) {
  let onMoveEnd: (() => void) | undefined
  const map = {
    getContainer: () => ({ clientWidth: 400, clientHeight: 300 }),
    project: ([x, y]: MeshPosition) => ({ x, y }),
    fitBounds: vi.fn(),
    easeTo: vi.fn(),
    getZoom: () => zoom,
    isMoving: () => canMove,
    once: (_type: string, listener: () => void) => {
      onMoveEnd = listener
    },
  }
  return { map: map as unknown as Map, ...map, endMove: () => onMoveEnd?.() }
}

describe('framePlaces', () => {
  it('goes ahead at once when every place can be seen, up to the covered edges', () => {
    const { map, fitBounds } = fakeMap()
    const onFramed = vi.fn()
    const corners: MeshPosition[] = [
      [40, 10],
      [380, 270],
    ]
    framePlaces(map, corners, PADDING, onFramed)
    expect(onFramed).toHaveBeenCalledOnce()
    expect(fitBounds).not.toHaveBeenCalled()
  })

  it.each<[string, MeshPosition]>([
    ['left', [39, 100]],
    ['right', [381, 100]],
    ['top', [100, 9]],
    ['bottom', [100, 271]],
  ])('moves for a place under the %s edge, then goes ahead', (_edge, hidden) => {
    const { map, fitBounds, endMove } = fakeMap()
    const onFramed = vi.fn()
    framePlaces(map, [[200, 150], hidden], PADDING, onFramed)
    expect(fitBounds).toHaveBeenCalledExactlyOnceWith(
      [
        [Math.min(200, hidden[0]), Math.min(150, hidden[1])],
        [Math.max(200, hidden[0]), Math.max(150, hidden[1])],
      ],
      { padding: PADDING, maxZoom: 12 },
    )
    expect(onFramed).not.toHaveBeenCalled()
    endMove()
    expect(onFramed).toHaveBeenCalledOnce()
  })

  it('goes ahead anyway when the map finds no room to move', () => {
    const onFramed = vi.fn()
    framePlaces(fakeMap({ canMove: false }).map, [[-5, 0]], PADDING, onFramed)
    expect(onFramed).toHaveBeenCalledOnce()
  })
})

describe('centreOnPlace', () => {
  it.each([
    ['zooms in from afar', 5, 11],
    ['stays as close as it is', 14, 14],
  ])('%s, centring in what can be seen', (_label, zoom, expected) => {
    const { map, easeTo } = fakeMap({ zoom })
    centreOnPlace(map, [1, 2], PADDING)
    expect(easeTo).toHaveBeenCalledExactlyOnceWith({
      center: [1, 2],
      zoom: expected,
      offset: [10, -10],
    })
  })
})
