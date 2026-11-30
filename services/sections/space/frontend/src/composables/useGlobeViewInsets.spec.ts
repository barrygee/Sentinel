import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import type { GlobeViewInsets } from '../globe/globeScene'
import { useGlobeViewInsets } from './useGlobeViewInsets'

interface Box {
  left: number
  right: number
  width: number
}

let wrapper: VueWrapper | null = null
let chrome: HTMLElement[] = []
let globeBox: Box = { left: 0, right: 1000, width: 1000 }

/** A piece of shell chrome at a fixed place on screen. */
function addChrome(
  tag: string,
  attributes: { id?: string; className?: string },
  box: Box,
  layout?: { offsetLeft: number; offsetWidth: number },
): HTMLElement {
  const element = document.createElement(tag)
  if (attributes.id) element.id = attributes.id
  if (attributes.className) element.className = attributes.className
  element.getBoundingClientRect = () => box as DOMRect
  if (layout) {
    Object.defineProperty(element, 'offsetLeft', { value: layout.offsetLeft })
    Object.defineProperty(element, 'offsetWidth', { value: layout.offsetWidth })
  }
  document.body.append(element)
  chrome.push(element)
  return element
}

/** The usual desktop shell: a 44px tab rail, its 386px panel beside it, a 44px rail on the right. */
function addDesktopChrome(): void {
  addChrome('nav', { id: 'map-sidebar-rail' }, { left: 0, right: 44, width: 44 })
  // The panel's slide transform moves its screen box but not its layout box.
  addChrome(
    'div',
    { id: 'map-sidebar' },
    { left: -430, right: -44, width: 386 },
    { offsetLeft: 44, offsetWidth: 386 },
  )
  addChrome('nav', { className: 'map-side-rail' }, { left: 956, right: 1000, width: 44 })
}

/** Mounts a component measuring a globe element; `withElement: false` leaves the ref empty. */
function mountHost(withElement = true): Ref<GlobeViewInsets> {
  let insets!: Ref<GlobeViewInsets>
  const Host = defineComponent({
    setup() {
      const element = ref<HTMLElement | null>(null)
      insets = useGlobeViewInsets(element)
      return () =>
        withElement
          ? h('div', {
              ref: (node: unknown) => {
                const host = node as HTMLElement | null
                if (host) host.getBoundingClientRect = () => globeBox as DOMRect
                element.value = host
              },
            })
          : h('div')
    },
  })
  wrapper = mount(Host, { attachTo: document.body })
  return insets
}

function setPanel(open: boolean): void {
  document.dispatchEvent(new CustomEvent('sentinel:sidebar-state', { detail: { open } }))
}

beforeEach(() => {
  setActivePinia(createPinia())
  globeBox = { left: 0, right: 1000, width: 1000 }
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  for (const element of chrome) element.remove()
  chrome = []
  document.body.removeAttribute('data-sidebar-open')
})

describe('useGlobeViewInsets', () => {
  it('counts the tab rail and the right rail while the panel is closed', () => {
    addDesktopChrome()
    expect(mountHost().value).toEqual({ left: 44, right: 44 })
  })

  it('counts the panel where it rests once it opens, and only the rail once it closes', () => {
    addDesktopChrome()
    const insets = mountHost()
    setPanel(true)
    expect(insets.value).toEqual({ left: 430, right: 44 })
    setPanel(false)
    expect(insets.value).toEqual({ left: 44, right: 44 })
  })

  it('reads a panel already open when the globe appears', () => {
    addDesktopChrome()
    document.body.setAttribute('data-sidebar-open', '')
    expect(mountHost().value).toEqual({ left: 430, right: 44 })
  })

  it('measures from the globe’s own left edge', () => {
    addDesktopChrome()
    globeBox = { left: 44, right: 1000, width: 956 }
    document.body.setAttribute('data-sidebar-open', '')
    expect(mountHost().value).toEqual({ left: 386, right: 44 })
  })

  it('ignores a panel that would leave under 40% of the globe: the small-screen drawer', () => {
    addChrome('nav', { id: 'map-sidebar-rail' }, { left: 0, right: 44, width: 44 })
    addChrome(
      'div',
      { id: 'map-sidebar' },
      { left: 44, right: 400, width: 356 },
      { offsetLeft: 44, offsetWidth: 356 },
    )
    globeBox = { left: 0, right: 600, width: 600 }
    document.body.setAttribute('data-sidebar-open', '')
    // 600 − 400 = 200 left uncovered, a third: the drawer covers the map anyway.
    expect(mountHost().value).toEqual({ left: 44, right: 0 })
  })

  it('counts nothing for chrome that is missing or folded away', () => {
    addChrome('nav', { id: 'map-sidebar-rail' }, { left: 0, right: 0, width: 0 })
    addChrome('nav', { className: 'map-side-rail' }, { left: 0, right: 0, width: 0 })
    expect(mountHost().value).toEqual({ left: 0, right: 0 })
    wrapper!.unmount()
    for (const element of chrome) element.remove()
    chrome = []
    setPanel(true)
    expect(mountHost().value).toEqual({ left: 0, right: 0 })
  })

  it('treats an event without a state as the panel closing', () => {
    addDesktopChrome()
    const insets = mountHost()
    setPanel(true)
    document.dispatchEvent(new CustomEvent('sentinel:sidebar-state'))
    expect(insets.value).toEqual({ left: 44, right: 44 })
  })

  it('measures again when the window resizes', () => {
    addDesktopChrome()
    const insets = mountHost()
    globeBox = { left: 100, right: 1000, width: 900 }
    window.dispatchEvent(new Event('resize'))
    expect(insets.value).toEqual({ left: 0, right: 44 })
  })

  it('measures again once the right rail folds or unfolds', async () => {
    addChrome('nav', { id: 'map-sidebar-rail' }, { left: 0, right: 44, width: 44 })
    const rightRail = addChrome(
      'nav',
      { className: 'map-side-rail' },
      { left: 956, right: 1000, width: 44 },
    )
    const insets = mountHost()
    expect(insets.value.right).toBe(44)
    rightRail.getBoundingClientRect = () => ({ left: 0, right: 0, width: 0 }) as DOMRect
    useAppStore().toggleSideMenu()
    await nextTick()
    await nextTick()
    expect(insets.value.right).toBe(0)
  })

  it('keeps the same value when nothing moved, so the globe isn’t told again', () => {
    addDesktopChrome()
    const insets = mountHost()
    const first = insets.value
    window.dispatchEvent(new Event('resize'))
    expect(insets.value).toBe(first)
  })

  it('never reports more than the globe is wide, or less than nothing', () => {
    addChrome('nav', { id: 'map-sidebar-rail' }, { left: 0, right: 1500, width: 1500 })
    addChrome('nav', { className: 'map-side-rail' }, { left: 1200, right: 1300, width: 100 })
    expect(mountHost().value).toEqual({ left: 1000, right: 0 })
  })

  it('waits for a globe element with a size', () => {
    addDesktopChrome()
    expect(mountHost(false).value).toEqual({ left: 0, right: 0 })
    wrapper!.unmount()
    globeBox = { left: 0, right: 0, width: 0 }
    expect(mountHost().value).toEqual({ left: 0, right: 0 })
  })
})
