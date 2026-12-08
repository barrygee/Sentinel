import { describe, it, expect, afterEach } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import BaseArmedRemoveAction from './BaseArmedRemoveAction.vue'

let mounted: VueWrapper | null = null
afterEach(() => {
  mounted?.unmount()
  mounted = null
  document.body.innerHTML = ''
})

function mountAction(props: Record<string, unknown> = {}): VueWrapper {
  mounted = mount(BaseArmedRemoveAction, {
    props: { subject: 'ISS from map', ...props },
    attachTo: document.body,
  })
  return mounted
}

const trigger = (wrapper: VueWrapper) => wrapper.get('button[aria-label="Remove ISS from map"]')
const confirmButton = (wrapper: VueWrapper) =>
  wrapper.get('button[aria-label="Confirm remove ISS from map"]')
const cancelButton = (wrapper: VueWrapper) =>
  wrapper.get('button[aria-label="Cancel remove ISS from map"]')
const status = (wrapper: VueWrapper) => wrapper.get('.ba-armed-remove-status')

describe('BaseArmedRemoveAction', () => {
  it('starts as a lone ✕ named for its subject, with a Remove tooltip', () => {
    const wrapper = mountAction()
    expect(wrapper.findAll('button')).toHaveLength(1)
    expect(trigger(wrapper).text()).toBe('✕')
    expect(trigger(wrapper).attributes('data-tooltip')).toBe('Remove')
    expect(trigger(wrapper).classes()).toContain('ba-armed-remove-trigger')
    expect(status(wrapper).text()).toBe('')
  })

  it('opens its tooltips below by default and on the side asked for', async () => {
    const below = mountAction()
    expect(trigger(below).classes()).toContain('ba-icon-action--tip-bottom')
    below.unmount()
    const left = mountAction({ tooltipSide: 'left' })
    expect(trigger(left).classes()).toContain('ba-icon-action--tip-left')
    await trigger(left).trigger('click')
    expect(confirmButton(left).classes()).toContain('ba-icon-action--tip-left')
    expect(cancelButton(left).classes()).toContain('ba-icon-action--tip-left')
  })

  it('arms on ✕ without removing: ✓ and a cancelling ✕ replace it, and ✓ takes focus', async () => {
    const wrapper = mountAction()
    await trigger(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.find('.ba-armed-remove-trigger').exists()).toBe(false)
    expect(confirmButton(wrapper).attributes('data-tooltip')).toBe('Confirm remove')
    expect(cancelButton(wrapper).attributes('data-tooltip')).toBe('Cancel')
    expect(document.activeElement).toBe(confirmButton(wrapper).element)
    expect(status(wrapper).text()).toBe('Confirm removal, or cancel')
  })

  it('emits confirm once from ✓ and goes back to a lone ✕', async () => {
    const wrapper = mountAction()
    await trigger(wrapper).trigger('click')
    await confirmButton(wrapper).trigger('click')
    expect(wrapper.emitted('confirm')).toEqual([[]])
    expect(wrapper.findAll('button')).toHaveLength(1)
    expect(wrapper.find('.ba-armed-remove-trigger').exists()).toBe(true)
    expect(status(wrapper).text()).toBe('')
  })

  it('cancels from the cancelling ✕ without removing, and focus returns to the ✕', async () => {
    const wrapper = mountAction()
    await trigger(wrapper).trigger('click')
    await cancelButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(wrapper.find('.ba-armed-remove-confirm').exists()).toBe(false)
    expect(document.activeElement).toBe(trigger(wrapper).element)
    expect(status(wrapper).text()).toBe('Removal cancelled')
  })

  it.each([
    ['✓', confirmButton],
    ['the cancelling ✕', cancelButton],
  ])('cancels on Escape from %s', async (_name, button) => {
    const wrapper = mountAction()
    await trigger(wrapper).trigger('click')
    await button(wrapper).trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(document.activeElement).toBe(trigger(wrapper).element)
  })

  it('ignores keys other than Escape while armed', async () => {
    const wrapper = mountAction()
    await trigger(wrapper).trigger('click')
    await confirmButton(wrapper).trigger('keydown', { key: 'a' })
    expect(wrapper.find('.ba-armed-remove-confirm').exists()).toBe(true)
  })

  it('keeps its clicks from reaching the row around it', async () => {
    let rowClicks = 0
    const host = document.createElement('div')
    host.addEventListener('click', () => rowClicks++)
    document.body.appendChild(host)
    mounted = mount(BaseArmedRemoveAction, { props: { subject: 'ISS from map' }, attachTo: host })
    await trigger(mounted).trigger('click')
    await cancelButton(mounted).trigger('click')
    await trigger(mounted).trigger('click')
    await confirmButton(mounted).trigger('click')
    expect(rowClicks).toBe(0)
  })

  it('has no axe violations, unarmed and armed', async () => {
    const wrapper = mountAction()
    expect(await axe(wrapper.element)).toHaveNoViolations()
    await trigger(wrapper).trigger('click')
    expect(await axe(wrapper.element)).toHaveNoViolations()
  })
})
