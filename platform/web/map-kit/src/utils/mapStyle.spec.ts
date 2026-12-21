import { describe, it, expect, vi } from 'vitest'
import type { Map, StyleSpecification } from 'maplibre-gl'
import {
  absoluteSpriteTransform,
  basemapStyleUrl,
  ignoreOfflineTileErrors,
  previewTilesTransform,
  setMapStyle,
} from './mapStyle'

function style(sprite: StyleSpecification['sprite']): StyleSpecification {
  return { version: 8, sources: {}, layers: [], sprite }
}

describe('absoluteSpriteTransform', () => {
  it('resolves a root-relative sprite URL against the page origin', () => {
    const next = style('/assets/sprites/ofm')
    const result = absoluteSpriteTransform(undefined, next)
    expect(result.sprite).toBe(`${window.location.origin}/assets/sprites/ofm`)
    // The rest of the style is carried over untouched, on a fresh object.
    expect(result).not.toBe(next)
    expect(result.layers).toBe(next.layers)
    expect(next.sprite).toBe('/assets/sprites/ofm')
  })

  it('leaves an already-absolute sprite URL alone', () => {
    const next = style('https://tiles.example/sprites/ofm')
    expect(absoluteSpriteTransform(undefined, next)).toBe(next)
  })

  it('leaves a style with no sprite alone', () => {
    const next = style(undefined)
    expect(absoluteSpriteTransform(undefined, next)).toBe(next)
  })

  it('leaves a multi-sprite array alone', () => {
    const next = style([{ id: 'ofm', url: '/assets/sprites/ofm' }])
    expect(absoluteSpriteTransform(undefined, next)).toBe(next)
  })

  it('ignores the previous style entirely', () => {
    const previous = style('/assets/sprites/old')
    const next = style('/assets/sprites/ofm')
    expect(absoluteSpriteTransform(previous, next).sprite).toBe(
      `${window.location.origin}/assets/sprites/ofm`,
    )
  })
})

describe('setMapStyle', () => {
  it('swaps the style by URL with the sprite transform attached', () => {
    const map = { setStyle: vi.fn() } as unknown as Map
    setMapStyle(map, '/assets/fiord.json')
    expect(map.setStyle).toHaveBeenCalledTimes(1)
    expect(map.setStyle).toHaveBeenCalledWith('/assets/fiord.json', {
      transformStyle: absoluteSpriteTransform,
    })
  })

  it('reads the basemap from the preview tiles when asked to', () => {
    const map = { setStyle: vi.fn() } as unknown as Map
    setMapStyle(map, '/assets/fiord.json', { previewTiles: true })
    expect(map.setStyle).toHaveBeenCalledWith('/assets/fiord.json', {
      transformStyle: previewTilesTransform,
    })
  })
})

describe('previewTilesTransform', () => {
  function bundledStyle(): StyleSpecification {
    return {
      version: 8,
      sprite: '/assets/sprites/ofm',
      sources: {
        openmaptiles: { type: 'vector', tiles: ['/api/offline-map/basemap/{z}/{x}/{y}'] },
        national_parks: { type: 'geojson', data: '/assets/national-parks.geojson' },
        other_tiles: { type: 'vector', tiles: ['/elsewhere/{z}/{x}/{y}'] },
        by_url: { type: 'vector', url: '/tilejson.json' },
      },
      layers: [],
    }
  }

  it('points the basemap source at the preview tiles', () => {
    const result = previewTilesTransform(undefined, bundledStyle())
    expect(result.sources.openmaptiles).toEqual({
      type: 'vector',
      tiles: ['/api/offline-map/preview/{z}/{x}/{y}'],
    })
  })

  it('leaves every other source as it is', () => {
    const next = bundledStyle()
    const result = previewTilesTransform(undefined, next)
    expect(result.sources.national_parks).toBe(next.sources.national_parks)
    expect(result.sources.other_tiles).toBe(next.sources.other_tiles)
    expect(result.sources.by_url).toBe(next.sources.by_url)
  })

  it('still makes the sprite URL absolute', () => {
    const result = previewTilesTransform(undefined, bundledStyle())
    expect(result.sprite).toBe(`${window.location.origin}/assets/sprites/ofm`)
  })

  it('swaps only the basemap URL among a source with several tile URLs', () => {
    const next = bundledStyle()
    next.sources.openmaptiles = {
      type: 'vector',
      tiles: ['/api/offline-map/basemap/{z}/{x}/{y}', '/mirror/{z}/{x}/{y}'],
    }
    const result = previewTilesTransform(undefined, next)
    expect((result.sources.openmaptiles as { tiles: string[] }).tiles).toEqual([
      '/api/offline-map/preview/{z}/{x}/{y}',
      '/mirror/{z}/{x}/{y}',
    ])
  })
})

describe('basemapStyleUrl', () => {
  it.each([
    ['dark', '/assets/fiord.json'],
    ['light', '/assets/osm-light.json'],
    ['night', '/assets/night.json'],
    ['green-camo', '/assets/green-camo.json'],
  ] as const)('picks the %s basemap', (theme, expected) => {
    expect(basemapStyleUrl(theme)).toBe(expected)
  })
})

describe('ignoreOfflineTileErrors', () => {
  function mapWithErrorHandler() {
    let errorHandler: ((event: { error?: unknown }) => void) | undefined
    const map = {
      on: vi.fn((eventName: string, handler: (event: { error?: unknown }) => void) => {
        if (eventName === 'error') errorHandler = handler
      }),
    }
    ignoreOfflineTileErrors(map as unknown as Map)
    return (event: { error?: unknown }) => errorHandler!(event)
  }

  it('stays quiet about a tile that failed because Sentinel is unreachable (status 0)', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const reportError = mapWithErrorHandler()
    reportError({ error: { status: 0, url: '/api/offline-map/basemap/2/1/1' } })
    expect(consoleError).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })

  it('still logs a server error, a missing url, or any other map error', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const reportError = mapWithErrorHandler()
    const serverError = { status: 500, url: '/api/offline-map/basemap/1/1/1' }
    const noUrl = { status: 0 }
    const styleError = new Error('style is broken')
    reportError({ error: serverError })
    reportError({ error: noUrl })
    reportError({ error: styleError })
    reportError({ error: null })
    expect(consoleError.mock.calls.map((call) => call[0])).toEqual([
      serverError,
      noUrl,
      styleError,
      null,
    ])
    consoleError.mockRestore()
  })
})
