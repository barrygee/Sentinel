import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import MeshLiveLog from './MeshLiveLog.vue'
import type { MeshStatus } from '../api/meshTypes'

/**
 * The live log, before packets arrive. What matters: it says why it is empty in
 * terms the operator can act on (still checking, no source, refused settings,
 * or simply nothing heard), as a polite status, under a labelled region.
 */

function status(overrides: Partial<MeshStatus> = {}): MeshStatus {
  return { configured: false, configError: null, sources: [], ...overrides }
}

const emptyMessage = (meshStatus: MeshStatus | null) =>
  mount(MeshLiveLog, { props: { status: meshStatus } })
    .get('[role="status"]')
    .text()

describe('MeshLiveLog', () => {
  it.each([
    ['before the first read', null, 'Checking the MeshCore sources…'],
    ['with no source', status(), 'No MeshCore source is set.'],
    [
      'with refused settings',
      status({ configError: 'bad' }),
      'The MeshCore settings can’t be used.',
    ],
    ['with a source but nothing heard', status({ configured: true }), 'No packets heard yet.'],
  ])('says why it is empty %s', (_label, meshStatus, message) => {
    expect(emptyMessage(meshStatus)).toBe(message)
  })

  it('names its region by its heading', () => {
    const wrapper = mount(MeshLiveLog, { props: { status: null } })
    const region = wrapper.get('section')
    const heading = wrapper.get('h2')
    expect(region.attributes('aria-labelledby')).toBe(heading.attributes('id'))
    expect(heading.text()).toBe('MESH TRAFFIC')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(MeshLiveLog, { props: { status: status() } })
    expect(await axe(wrapper.html())).toHaveNoViolations()
  })
})
