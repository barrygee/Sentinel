import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { MESH_PACKET_SYMBOLS } from '../map/meshSymbols'
import { useMeshLogStore } from '../stores/meshLogStore'
import { useMeshStore } from '../stores/meshStore'
import { HEARD_AT, meshNode } from '../testing/meshFixtures'
import MeshLogFilters from './MeshLogFilters.vue'

/**
 * The packet filters. What matters: a node can be found and chosen from the
 * keyboard alone, the options hold still while choosing, and the folded header
 * says when filters are on.
 */

const NODES = [
  meshNode('aa11', { name: 'Coast Relay', lastActiveAt: HEARD_AT + 2 }),
  meshNode('bb22', { name: 'Dale Relay', lastActiveAt: HEARD_AT + 1 }),
  meshNode('cc33', { name: null, role: 'sensor' }),
]

async function mountFilters() {
  const filters = mount(MeshLogFilters, { attachTo: document.body })
  await filters.get('button[aria-expanded]').trigger('click')
  const pickers = filters.findAll('.mesh-node-picker')
  const picker = (index: number) => {
    const root = pickers[index]!
    const input = root.get<HTMLInputElement>('input')
    return {
      root,
      input,
      shown: () => input.element.value,
      options: () => root.findAll('[role="option"]').map((option) => option.get('span').text()),
      active: () =>
        root.findAll('[aria-selected="true"]').map((option) => option.get('span').text()),
      press: (key: string) => input.trigger('keydown', { key }),
    }
  }
  const button = (name: string) => filters.findAll('button').find((found) => found.text() === name)
  return { filters, picker, button, log: useMeshLogStore() }
}

describe('MeshLogFilters', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useMeshStore().setNodes(NODES)
    document.body.innerHTML = ''
  })

  it('stays folded until wanted, and says how many filters are on', async () => {
    const filters = mount(MeshLogFilters)
    const header = filters.get('button[aria-expanded]')
    expect(header.attributes('aria-expanded')).toBe('false')
    expect(header.text()).toBe('Packet filters')
    useMeshLogStore().filterByNode('via', 'aa11')
    await filters.vm.$nextTick()
    expect(header.text()).toBe('Packet filters (1 on)')
  })

  it.each([
    [0, 'Sender', 'sender'],
    [1, 'Via', 'via'],
    [2, 'Receiver', 'receiver'],
  ] as const)('sets the filter picker %d is labelled for: %s', async (index, label, filter) => {
    const { picker, log } = await mountFilters()
    const { root, input, press } = picker(index)
    expect(root.get(`label[for="${input.attributes('id')}"]`).text()).toBe(label)
    await input.setValue('coast')
    await press('Enter')
    expect(log.nodeFilters[filter]).toBe('aa11')
    expect(log.activeFilterCount).toBe(1)
  })

  describe('choosing a node', () => {
    it('finds nodes by name or key, latest active first, and says when none match', async () => {
      const { picker } = await mountFilters()
      const { root, input, options } = picker(0)
      await input.setValue('RELAY')
      expect(options()).toEqual(['Coast Relay', 'Dale Relay'])
      expect(input.attributes('aria-expanded')).toBe('true')
      await input.setValue('cc')
      expect(options()).toEqual(['cc33'])
      await input.setValue('nobody')
      expect(options()).toEqual([])
      expect(input.attributes('aria-expanded')).toBe('false')
      expect(root.get('[role="status"]').text()).toBe('No node matches.')
    })

    it('offers two hundred at most', async () => {
      useMeshStore().setNodes(
        Array.from({ length: 201 }, (_unused, index) => meshNode(`ff${index}`)),
      )
      const { picker } = await mountFilters()
      await picker(0).input.setValue('ff')
      expect(picker(0).options()).toHaveLength(200)
    })

    it('opens the whole list on a click, any node first, at the current choice', async () => {
      const { picker, log } = await mountFilters()
      const { input, options, active, press } = picker(0)
      await input.trigger('click')
      expect(options()).toEqual(['Any node', 'Coast Relay', 'Dale Relay', 'cc33'])
      expect(active()).toEqual(['Any node'])
      await press('ArrowDown')
      await press('Enter')
      expect(log.nodeFilters.sender).toBe('aa11')

      await input.trigger('click')
      expect(active()).toEqual(['Coast Relay'])
      // A second click only moves the text cursor.
      await press('ArrowDown')
      await input.trigger('click')
      expect(active()).toEqual(['Dale Relay'])
    })

    it('goes back to any node from the list', async () => {
      const { picker, log } = await mountFilters()
      log.filterByNode('sender', 'aa11')
      const { root, input, options } = picker(0)
      await input.trigger('click')
      await root.get('[role="option"]').trigger('mousedown')
      expect(log.nodeFilters.sender).toBeNull()
      expect(options()).toEqual([])
    })

    it('selects the text on opening, so typing replaces it', async () => {
      useMeshLogStore().filterByNode('sender', 'aa11')
      const { picker } = await mountFilters()
      const { input } = picker(0)
      input.element.setSelectionRange(0, 0)
      await input.trigger('click')
      await vi.waitFor(() => {
        expect(input.element.selectionStart).toBe(0)
        expect(input.element.selectionEnd).toBe('Coast Relay'.length)
      })
    })

    it('opens and closes from the arrow, keeping the field focused', async () => {
      const { picker } = await mountFilters()
      const { root, input, options } = picker(0)
      const arrow = root.get('.mesh-node-picker-arrow')
      await arrow.trigger('click')
      expect(options()).toHaveLength(4)
      expect(document.activeElement).toBe(input.element)
      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      arrow.element.dispatchEvent(press)
      expect(press.defaultPrevented).toBe(true)
      await arrow.trigger('click')
      expect(options()).toEqual([])
    })

    it.each(['ArrowDown', 'ArrowUp'])('opens on %s, unless nothing matches', async (key) => {
      const { picker } = await mountFilters()
      const { input, options, active, press } = picker(0)
      await press(key)
      expect(active()).toEqual(['Any node'])
      await input.setValue('nobody')
      await press(key)
      expect(options()).toEqual([])
    })

    it('closes on Escape without passing it on', async () => {
      const { filters, picker } = await mountFilters()
      const { input, press, options } = picker(0)
      let heard = 0
      filters.element.addEventListener('keydown', () => (heard += 1))
      await input.trigger('click')
      await press('Escape')
      expect(options()).toEqual([])
      expect(heard).toBe(0)
    })

    it.each(['closed', 'taken away'])('is content to be %s as soon as it opens', async (way) => {
      const { filters, picker } = await mountFilters()
      const { input, options } = picker(0)
      input.element.click()
      if (way === 'closed') input.element.dispatchEvent(new FocusEvent('blur'))
      else filters.unmount()
      // Scrolling to the active option waits a tick; an error then would fail the run.
      await nextTick()
      await nextTick()
      if (way === 'closed') expect(options()).toEqual([])
      else expect(document.querySelector('[role="option"]')).toBeNull()
    })

    it('scrolls the list only as far as the active option needs', async () => {
      const { picker } = await mountFilters()
      const { root, input, press } = picker(0)
      const list = root.get('[role="listbox"]').element
      // Rows of 34 px in a list two rows high.
      Object.defineProperty(list, 'clientHeight', { value: 68 })
      const size = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(34)
      const top = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
        this: HTMLElement,
      ) {
        return [...list.children].indexOf(this) * 34
      })
      await input.trigger('click')
      const scrolled: number[] = []
      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
        await press(key)
        await nextTick()
        scrolled.push(list.scrollTop)
      }
      expect(scrolled).toEqual([0, 34, 68, 68, 34, 0])
      size.mockRestore()
      top.mockRestore()
    })

    it('moves through the options with the arrows, round both ends', async () => {
      const { picker, log } = await mountFilters()
      const { root, input, press, active } = picker(0)
      await input.setValue('relay')
      expect(active()).toEqual([])
      expect(input.attributes('aria-activedescendant')).toBeUndefined()
      await press('ArrowUp')
      expect(active()).toEqual(['Dale Relay'])
      await press('ArrowDown')
      expect(active()).toEqual(['Coast Relay'])
      await press('ArrowDown')
      expect(active()).toEqual(['Dale Relay'])
      const activeId = input.attributes('aria-activedescendant')
      expect(root.get(`[id="${activeId}"]`).attributes('aria-selected')).toBe('true')
      await press('Enter')
      expect(log.nodeFilters.sender).toBe('bb22')
      expect(picker(0).shown()).toBe('Dale Relay')
      expect(input.attributes('aria-expanded')).toBe('false')
    })

    it('keeps the options where they are when nodes change meanwhile', async () => {
      const { picker, log } = await mountFilters()
      const { input, press, active } = picker(0)
      await input.setValue('relay')
      await press('ArrowDown')
      useMeshStore().setNodes([
        ...NODES.slice(0, 1),
        meshNode('bb22', { name: 'Dale Relay', lastActiveAt: HEARD_AT + 9 }),
      ])
      await input.trigger('focus')
      expect(active()).toEqual(['Coast Relay'])
      await press('Enter')
      expect(log.nodeFilters.sender).toBe('aa11')
    })

    it('chooses with the mouse, before the field loses focus', async () => {
      const { picker, log } = await mountFilters()
      const { root, input } = picker(1)
      await input.setValue('dale')
      const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
      root.get('[role="option"]').element.dispatchEvent(press)
      expect(press.defaultPrevented).toBe(true)
      expect(log.nodeFilters.via).toBe('bb22')
    })

    it.each(['Escape', 'leaving the field'])('gives up the search on %s', async (way) => {
      const { picker, log } = await mountFilters()
      log.filterByNode('sender', 'aa11')
      const { input, press, shown, options } = picker(0)
      await input.setValue('dale')
      if (way === 'Escape') await press('Escape')
      else await input.trigger('blur')
      expect(options()).toEqual([])
      expect(shown()).toBe('Coast Relay')
      expect(log.nodeFilters.sender).toBe('aa11')
    })

    it('keeps Escape to itself only while searching', async () => {
      const { filters, picker } = await mountFilters()
      const { input, press } = picker(0)
      let heard = 0
      filters.element.addEventListener('keydown', () => (heard += 1))
      await input.setValue('dale')
      await press('Escape')
      expect(heard).toBe(0)
      await press('Escape')
      expect(heard).toBe(1)
    })

    it('ignores other keys, and keys with nothing to choose', async () => {
      const { picker, log } = await mountFilters()
      const { input, press, active } = picker(0)
      await press('Enter')
      await press('ArrowDown')
      await input.setValue('relay')
      await press('x')
      expect(active()).toEqual([])
      expect(log.nodeFilters.sender).toBeNull()
    })

    it('goes back to any node when emptied, or cleared', async () => {
      const { filters, picker, log } = await mountFilters()
      log.filterByNode('sender', 'aa11')
      await filters.vm.$nextTick()
      const { input, press } = picker(0)
      await input.setValue('')
      await press('Enter')
      expect(log.nodeFilters.sender).toBeNull()

      log.filterByNode('sender', 'aa11')
      await filters.vm.$nextTick()
      await filters.get('[aria-label="Clear Sender"]').trigger('click')
      expect(log.nodeFilters.sender).toBeNull()
      expect(document.activeElement).toBe(input.element)
      expect(filters.find('[aria-label="Clear Sender"]').exists()).toBe(false)
    })

    it('shows the key of a chosen node it doesn’t know', async () => {
      useMeshLogStore().filterByNode('sender', '0123456789')
      const { picker } = await mountFilters()
      expect(picker(0).shown()).toBe('01234567')
    })
  })

  it('switches kinds of packet on and off, or back to all', async () => {
    const { button, log } = await mountFilters()
    expect(button('All')!.attributes('aria-pressed')).toBe('true')
    for (const { label } of Object.values(MESH_PACKET_SYMBOLS)) {
      expect(button(label)!.attributes('aria-pressed')).toBe('false')
    }
    await button(MESH_PACKET_SYMBOLS.trace.label)!.trigger('click')
    expect(log.kinds).toEqual(['trace'])
    expect(button(MESH_PACKET_SYMBOLS.trace.label)!.attributes('aria-pressed')).toBe('true')
    expect(button('All')!.attributes('aria-pressed')).toBe('false')
    await button('All')!.trigger('click')
    expect(log.kinds).toEqual([])
  })

  it('clears every filter at once, offering to only when one is on', async () => {
    const { filters, button, log } = await mountFilters()
    expect(button('Clear filters')).toBeUndefined()
    log.toggleKind('trace')
    log.filterByNode('via', 'aa11')
    await filters.vm.$nextTick()
    await button('Clear filters')!.trigger('click')
    expect(log.activeFilterCount).toBe(0)
  })

  it('has no accessibility violations while choosing', async () => {
    const { filters, picker } = await mountFilters()
    await picker(0).input.setValue('relay')
    await picker(0).press('ArrowDown')
    expect(await axe(filters.element)).toHaveNoViolations()
  })
})
