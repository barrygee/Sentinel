import { describe, expect, it, vi } from 'vitest'
import type { Map as MapLibreMap } from 'maplibre-gl'
import {
  hideMapCreditOnFirstMove,
  MAP_ATTRIBUTION_CONTROL,
  MAP_CREDIT_HIDDEN_CLASS,
  TERRAIN_ATTRIBUTION,
} from './mapAttribution'

type MoveHandler = (event: { originalEvent?: Event }) => void

/** A stand-in map with a real container holding (or not) MapLibre's credit. */
function fakeMap({ withCredit = true }: { withCredit?: boolean } = {}) {
  const container = document.createElement('div')
  const credit = document.createElement('details')
  credit.className = 'maplibregl-ctrl maplibregl-ctrl-attrib'
  if (withCredit) container.append(credit)
  const handlers = new Set<MoveHandler>()
  const map = {
    getContainer: () => container,
    on: vi.fn((event: string, handler: MoveHandler) => {
      if (event === 'movestart') handlers.add(handler)
    }),
    off: vi.fn((event: string, handler: MoveHandler) => {
      if (event === 'movestart') handlers.delete(handler)
    }),
  }
  const moveStart = (originalEvent?: Event) => {
    for (const handler of [...handlers]) handler({ originalEvent })
  }
  return { map: map as unknown as MapLibreMap, credit, handlers, moveStart }
}

describe('mapAttribution', () => {
  it('uses the full credit, which MapLibre never collapses to its (i) button', () => {
    expect(MAP_ATTRIBUTION_CONTROL).toEqual({ compact: false })
  })

  describe('hideMapCreditOnFirstMove', () => {
    it('leaves the credit showing until the map moves', () => {
      const { map, credit } = fakeMap()
      hideMapCreditOnFirstMove(map)
      expect(credit.classList.contains(MAP_CREDIT_HIDDEN_CLASS)).toBe(false)
    })

    it('hides the credit when the user moves the map, then stops listening', () => {
      const { map, credit, handlers, moveStart } = fakeMap()
      hideMapCreditOnFirstMove(map)

      moveStart(new MouseEvent('mousedown'))

      expect(credit.classList.contains(MAP_CREDIT_HIDDEN_CLASS)).toBe(true)
      expect(handlers.size).toBe(0)
    })

    // The first framing and following a tracked aircraft are the app's own
    // camera moves: they carry no input event and must not hide the credit.
    it('keeps the credit through the app’s own camera moves, still listening', () => {
      const { map, credit, handlers, moveStart } = fakeMap()
      hideMapCreditOnFirstMove(map)

      moveStart(undefined)

      expect(credit.classList.contains(MAP_CREDIT_HIDDEN_CLASS)).toBe(false)
      expect(handlers.size).toBe(1)
      moveStart(new KeyboardEvent('keydown'))
      expect(credit.classList.contains(MAP_CREDIT_HIDDEN_CLASS)).toBe(true)
    })

    it('does nothing harmful on a map with no credit control', () => {
      const { map, handlers, moveStart } = fakeMap({ withCredit: false })
      hideMapCreditOnFirstMove(map)

      expect(() => moveStart(new WheelEvent('wheel'))).not.toThrow()
      expect(handlers.size).toBe(0)
    })
  })

  it('credits Mapterhorn with a link to its list of terrain sources', () => {
    const credit = new DOMParser().parseFromString(TERRAIN_ATTRIBUTION, 'text/html').body
    const link = credit.querySelector('a')
    expect(link?.textContent).toBe('© Mapterhorn')
    expect(link?.getAttribute('href')).toBe('https://mapterhorn.com/attribution/')
    // Opens in a new tab without handing the new page a reference back.
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener')
  })
})
