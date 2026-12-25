import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { effectScope } from 'vue'
import type { Map } from 'maplibre-gl'
import { useMeshStore } from '@sentinel/meshcore/stores/meshStore'
import { commsMapCoveredEdges, useMeshMapReveal } from './useMeshMapReveal'

/**
 * Making room for what the mesh log shows on the map. What matters: on a phone
 * the sidebar gets out of the way and focus goes to the map; beside the map it
 * stays, and routes are framed clear of it.
 */

function setWidth(width: 'phone' | 'desktop'): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(min-width: 769px)' && width === 'desktop',
  }))
}

describe('commsMapCoveredEdges', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.removeAttribute('data-sidebar-open')
  })

  it.each([
    ['an open sidebar beside the map', 'desktop', true, 430],
    ['a closed sidebar', 'desktop', false, 0],
    ['a sidebar over the map, which is about to go', 'phone', true, 0],
  ] as const)('counts %s', (_label, width, isOpen, left) => {
    setWidth(width)
    document.body.toggleAttribute('data-sidebar-open', isOpen)
    expect(commsMapCoveredEdges()).toEqual({ top: 60, right: 44, bottom: 110, left })
  })
})

describe('useMeshMapReveal', () => {
  const focus = vi.fn()
  const onHide = vi.fn()
  const map = { getCanvas: () => ({ focus }) } as unknown as Map

  function reveal(currentMap: Map | null = map) {
    const scope = effectScope()
    scope.run(() => useMeshMapReveal(() => currentMap))
    const ask = () => useMeshStore().requestOnMap({ kind: 'locate', position: [1, 2] })
    return { scope, ask }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    focus.mockReset()
    onHide.mockReset()
    document.addEventListener('sentinel:hide-sidebar', onHide)
  })
  afterEach(() => {
    document.removeEventListener('sentinel:hide-sidebar', onHide)
    vi.unstubAllGlobals()
  })

  it('hides the sidebar on a phone, and moves focus to the map', () => {
    setWidth('phone')
    reveal().ask()
    expect(onHide).toHaveBeenCalledOnce()
    expect(focus).toHaveBeenCalledOnce()
  })

  it('copes with the map having gone', () => {
    setWidth('phone')
    reveal(null).ask()
    expect(onHide).toHaveBeenCalledOnce()
    expect(focus).not.toHaveBeenCalled()
  })

  it('leaves the sidebar and focus alone beside the map', () => {
    setWidth('desktop')
    reveal().ask()
    expect(onHide).not.toHaveBeenCalled()
    expect(focus).not.toHaveBeenCalled()
  })

  it('stops when the view goes', () => {
    setWidth('phone')
    const { scope, ask } = reveal()
    scope.stop()
    ask()
    expect(onHide).not.toHaveBeenCalled()
  })
})
