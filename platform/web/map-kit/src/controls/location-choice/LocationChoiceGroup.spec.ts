import { describe, it, expect, afterEach } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import LocationChoiceGroup from './LocationChoiceGroup.vue'
import type { LocationChoice } from '../../composables/useLocationChoices'

/**
 * The shared single-select list of places. It decides nothing about what a
 * pick means — it only emits the choice — so the tests cover the radio-group
 * contract: one tab stop that lands on the current choice, arrow/Home/End keys
 * that choose as they move, and disabled rows that refuse the pick.
 */

enableAutoUnmount(afterEach)

function choice(key: string, overrides: Partial<LocationChoice> = {}): LocationChoice {
  return {
    key,
    name: key.toUpperCase(),
    detail: '0.00000° N 0.00000° E',
    sdrManagerHostId: null,
    disabled: false,
    selected: false,
    ...overrides,
  }
}

function mountGroup(choices: LocationChoice[]) {
  return mount(LocationChoiceGroup, {
    props: { choices, groupLabel: 'Centre on' },
    attachTo: document.body,
  })
}

type Wrapper = ReturnType<typeof mountGroup>
const rows = (wrapper: Wrapper) => wrapper.findAll('[role="radio"]')
const picked = (wrapper: Wrapper) =>
  (wrapper.emitted('select') ?? []).map(([emitted]) => (emitted as LocationChoice).key)

describe('LocationChoiceGroup', () => {
  it('is a radio group named by its label', () => {
    const wrapper = mountGroup([choice('a')])
    expect(wrapper.get('[role="radiogroup"]').attributes('aria-label')).toBe('Centre on')
  })

  it('puts the one tab stop on the selected row', () => {
    const wrapper = mountGroup([choice('a'), choice('b', { selected: true }), choice('c')])
    expect(rows(wrapper).map((row) => row.attributes('tabindex'))).toEqual(['-1', '0', '-1'])
  })

  it('puts the tab stop on the first row when nothing is selected', () => {
    const wrapper = mountGroup([choice('a'), choice('b')])
    expect(rows(wrapper).map((row) => row.attributes('tabindex'))).toEqual(['0', '-1'])
  })

  it('moves the tab stop when the selection changes from outside', async () => {
    const wrapper = mountGroup([choice('a', { selected: true }), choice('b')])
    await wrapper.setProps({ choices: [choice('a'), choice('b', { selected: true })] })
    expect(rows(wrapper).map((row) => row.attributes('tabindex'))).toEqual(['-1', '0'])
  })

  it('emits the clicked choice, and nothing for a disabled one', async () => {
    const wrapper = mountGroup([choice('a', { disabled: true }), choice('b')])
    await rows(wrapper)[0]!.trigger('click')
    await rows(wrapper)[1]!.trigger('click')
    expect(picked(wrapper)).toEqual(['b'])
  })

  it('chooses as the arrow keys move, wrapping at both ends', async () => {
    const wrapper = mountGroup([choice('a', { selected: true }), choice('b'), choice('c')])
    const group = wrapper.get('[role="radiogroup"]')
    await group.trigger('keydown', { key: 'ArrowDown' })
    await group.trigger('keydown', { key: 'ArrowRight' })
    await group.trigger('keydown', { key: 'ArrowDown' })
    await group.trigger('keydown', { key: 'ArrowUp' })
    await group.trigger('keydown', { key: 'ArrowLeft' })
    expect(picked(wrapper)).toEqual(['b', 'c', 'a', 'c', 'b'])
    expect(document.activeElement).toBe(rows(wrapper)[1]!.element)
  })

  it('jumps to the ends with Home and End', async () => {
    const wrapper = mountGroup([choice('a'), choice('b'), choice('c')])
    const group = wrapper.get('[role="radiogroup"]')
    await group.trigger('keydown', { key: 'End' })
    await group.trigger('keydown', { key: 'Home' })
    expect(picked(wrapper)).toEqual(['c', 'a'])
  })

  it('moves focus onto a disabled row without choosing it', async () => {
    const wrapper = mountGroup([choice('a', { selected: true }), choice('b', { disabled: true })])
    await wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows(wrapper)[1]!.element)
    expect(picked(wrapper)).toEqual([])
  })

  it('ignores other keys', async () => {
    const wrapper = mountGroup([choice('a'), choice('b')])
    await wrapper.get('[role="radiogroup"]').trigger('keydown', { key: 'Tab' })
    expect(picked(wrapper)).toEqual([])
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountGroup([choice('a', { selected: true }), choice('b', { disabled: true })])
    expect(
      await axe(wrapper.element, { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
