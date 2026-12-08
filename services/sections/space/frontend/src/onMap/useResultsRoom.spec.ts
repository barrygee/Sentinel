// useResultsRoom: whether the FILTER results under ON THE MAP have too little
// room. jsdom has neither ResizeObserver nor layout, so both are stubbed: the
// observer records what it watches and its callback is fired by hand, and
// each element's box and scroll sizes are set per test.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, type Ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { MIN_RESULTS_ROOM_PX, useResultsRoom } from './useResultsRoom'

class FakeResizeObserver {
  static instances: FakeResizeObserver[] = []
  observed: Element[] = []
  disconnected = false
  constructor(readonly callback: () => void) {
    FakeResizeObserver.instances.push(this)
  }
  observe(element: Element): void {
    this.observed.push(element)
  }
  disconnect(): void {
    this.disconnected = true
  }
}

let wrapper: VueWrapper | null = null

beforeEach(() => {
  FakeResizeObserver.instances = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** Gives an element a fixed bottom edge, as the layout would. */
function setBottom(element: Element, bottom: number): void {
  element.getBoundingClientRect = () => ({ bottom }) as DOMRect
}

/** Gives an element scroll sizes: how tall its content is, and how much shows. */
function setScroll(element: Element, scrollHeight: number, clientHeight: number): void {
  Object.defineProperty(element, 'scrollHeight', { configurable: true, value: scrollHeight })
  Object.defineProperty(element, 'clientHeight', { configurable: true, value: clientHeight })
}

interface Mounted {
  cramped: Ref<boolean>
  pane: HTMLElement
  section: HTMLElement
  body: HTMLElement
  content: HTMLElement
}

/**
 * Mounts a pane holding a section (body > content), the shape SpaceOnMapSection
 * renders. `folded` leaves the body out, as a folded section's body reads.
 */
function mountRoom(options: { folded?: boolean; withContent?: boolean } = {}): Mounted {
  const host = document.createElement('div')
  document.body.appendChild(host)
  let cramped!: Ref<boolean>
  const Host = defineComponent({
    setup() {
      const section = ref<HTMLElement | null>(null)
      const content = ref<HTMLElement | null>(null)
      cramped = useResultsRoom(
        section,
        () => (options.folded ? null : section.value!.querySelector<HTMLElement>('.body')),
        content,
      ).cramped
      return () =>
        h('div', { ref: section, class: 'section' }, [
          h('div', { class: 'body' }, [
            options.withContent === false ? null : h('div', { ref: content, class: 'content' }),
          ]),
        ])
    },
  })
  wrapper = mount(Host, { attachTo: host })
  const section = host.querySelector<HTMLElement>('.section')!
  return {
    cramped,
    // The section's own parent stands for the FILTER pane.
    pane: section.parentElement!,
    section,
    body: host.querySelector<HTMLElement>('.body')!,
    content: host.querySelector<HTMLElement>('.content')!,
  }
}

/** Fires the observer's callback, as the browser does after a resize. */
function resize(): void {
  FakeResizeObserver.instances[0]!.callback()
}

describe('useResultsRoom', () => {
  it('needs room for two result rows (63px each, plus the 9px gap above the first)', () => {
    expect(MIN_RESULTS_ROOM_PX).toBe(135)
  })

  it('watches the section, the pane and the section content', () => {
    const { pane, section, content } = mountRoom()
    expect(FakeResizeObserver.instances).toHaveLength(1)
    expect(FakeResizeObserver.instances[0]!.observed).toEqual([section, pane, content])
  })

  it('watches only the section and the pane when there is no content element', () => {
    const { pane, section } = mountRoom({ withContent: false })
    expect(FakeResizeObserver.instances[0]!.observed).toEqual([section, pane])
  })

  it('starts uncramped, before the first measurement', () => {
    expect(mountRoom().cramped.value).toBe(false)
  })

  it('is not cramped while two rows fit under the section', () => {
    const room = mountRoom()
    setBottom(room.pane, 1000)
    setBottom(room.section, 1000 - MIN_RESULTS_ROOM_PX)
    setScroll(room.body, 400, 400)
    resize()
    expect(room.cramped.value).toBe(false)
  })

  it('is cramped once a pixel short of two rows', () => {
    const room = mountRoom()
    setBottom(room.pane, 1000)
    setBottom(room.section, 1000 - MIN_RESULTS_ROOM_PX + 1)
    setScroll(room.body, 400, 400)
    resize()
    expect(room.cramped.value).toBe(true)
  })

  it('counts what the body scrolls out of sight as section height', () => {
    // The box ends 300px above the pane foot, but 200px of content is
    // scrolled away: only 100px is really left.
    const room = mountRoom()
    setBottom(room.pane, 1000)
    setBottom(room.section, 700)
    setScroll(room.body, 600, 400)
    resize()
    expect(room.cramped.value).toBe(true)
    // Shut the open row: the content fits again and the room comes back.
    setScroll(room.body, 400, 400)
    resize()
    expect(room.cramped.value).toBe(false)
  })

  it('treats a folded section as scrolling nothing', () => {
    const room = mountRoom({ folded: true })
    setBottom(room.pane, 1000)
    setBottom(room.section, 700)
    // Would read as cramped if the body's scroll were counted.
    setScroll(room.body, 900, 0)
    resize()
    expect(room.cramped.value).toBe(false)
  })

  it('stops watching when unmounted', () => {
    mountRoom()
    wrapper!.unmount()
    wrapper = null
    expect(FakeResizeObserver.instances[0]!.disconnected).toBe(true)
  })

  it('never reports cramped where there is no ResizeObserver (jsdom), and unmounts cleanly', () => {
    vi.unstubAllGlobals()
    const original = globalThis.ResizeObserver
    // @ts-expect-error -- removing the global to stand for a browser without it.
    delete globalThis.ResizeObserver
    try {
      const room = mountRoom()
      expect(room.cramped.value).toBe(false)
      wrapper!.unmount()
      wrapper = null
    } finally {
      if (original) globalThis.ResizeObserver = original
    }
  })
})
