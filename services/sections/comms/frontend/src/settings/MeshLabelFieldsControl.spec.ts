import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { axe } from 'jest-axe'
import { DEFAULT_MESH_LABEL_FIELDS } from '@sentinel/meshcore/map/meshLabel'
import * as settingsApi from '@sentinel/shell-api/services/settingsApi'
import { useCommsStore } from '../stores/comms'
import MeshLabelFieldsControl from './MeshLabelFieldsControl.vue'

/**
 * Settings › COMMS › MESH › Mesh Label Fields. What matters: it shows what is saved,
 * the map follows a change at once, and only APPLY CHANGES saves it.
 */

function answerSettings(settings: object): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => settings })),
  )
}

async function mountControl() {
  const wrapper = mount(MeshLabelFieldsControl, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

const shownFields = (wrapper: Awaited<ReturnType<typeof mountControl>>) =>
  wrapper
    .findAll<HTMLInputElement>('input[type="checkbox"]')
    .filter(({ element }) => element.checked)
    .map((box) => box.attributes('aria-label'))

describe('MeshLabelFieldsControl', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    answerSettings({})
    vi.spyOn(settingsApi, 'put').mockResolvedValue(undefined)
  })

  it('offers each field by name, with the symbol and name on to begin with', async () => {
    const wrapper = await mountControl()
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(boxes.map((box) => box.attributes('aria-label'))).toEqual([
      'Node symbol',
      'Name',
      'Role',
      'Last heard',
      'Start of public key',
      'Position',
    ])
    expect(shownFields(wrapper)).toEqual(['Node symbol', 'Name'])
    expect(await axe(wrapper.element)).toHaveNoViolations()
    wrapper.unmount()
  })

  it('shows what is saved, and reads it again when the settings file changes', async () => {
    answerSettings({ meshLabelFields: { name: false, role: true } })
    const wrapper = await mountControl()
    expect(shownFields(wrapper)).toEqual(['Node symbol', 'Role'])
    answerSettings({ meshLabelFields: { position: true } })
    document.dispatchEvent(new CustomEvent('sentinel:config-uploaded'))
    await flushPromises()
    expect(shownFields(wrapper)).toEqual(['Node symbol', 'Role', 'Position'])
    expect(wrapper.emitted('stage')).toBeUndefined()
    wrapper.unmount()
  })

  it('changes the map at once, and saves every change on APPLY CHANGES', async () => {
    const wrapper = await mountControl()
    await wrapper.get('[aria-label="Last heard"]').trigger('change')
    await wrapper.get('[aria-label="Name"]').trigger('change')
    const chosen = { ...DEFAULT_MESH_LABEL_FIELDS, heard: true, name: false }
    expect(useCommsStore().meshLabelFields).toEqual(chosen)
    expect(shownFields(wrapper)).toEqual(['Node symbol', 'Last heard'])
    expect(settingsApi.put).not.toHaveBeenCalled()

    const [save] = wrapper.emitted<[() => Promise<unknown>]>('stage')!.at(-1)!
    await save()
    expect(settingsApi.put).toHaveBeenCalledExactlyOnceWith('comms', 'meshLabelFields', chosen)
    wrapper.unmount()
  })
})
