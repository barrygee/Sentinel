import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import IconRailSubPanel from './IconRailSubPanel.vue'

enableAutoUnmount(afterEach)

function mountPanel(attrs: Record<string, string> = {}) {
  return mount(IconRailSubPanel, {
    attrs,
    slots: {
      default:
        '<button data-tooltip="AUTO-ROTATE">Auto-rotate</button><button data-tooltip="SPIN">Spin</button>',
    },
  })
}

describe('IconRailSubPanel', () => {
  it('stacks its sub-buttons in order inside the strip', () => {
    const wrapper = mountPanel()
    expect(wrapper.classes()).toContain('icon-rail-sub-panel')
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual([
      'Auto-rotate',
      'Spin',
    ])
  })

  it('takes the id and classes it is given', () => {
    const wrapper = mountPanel({ id: 'space-globe-sub-panel', class: 'sm-accordion-panel' })
    expect(wrapper.attributes('id')).toBe('space-globe-sub-panel')
    expect(wrapper.classes()).toEqual(
      expect.arrayContaining(['icon-rail-sub-panel', 'sm-accordion-panel']),
    )
  })

  // jsdom never applies the SFC's scoped <style>, so the strip's colour is
  // checked in the source: a revert to the old --color-border grey (or to the
  // theme-following --surface) goes red. A rail stays dark in the light theme.
  it('paints the strip with the shared rail-surface token', () => {
    // (path from cwd, not import.meta.url — under jsdom that URL is http-scheme)
    const componentSource = readFileSync(
      resolve(process.cwd(), 'src/base/IconRailSubPanel.vue'),
      'utf8',
    )
    expect(componentSource).toMatch(
      /\.icon-rail-sub-panel\s*\{[^}]*background:\s*var\(--rail-surface\)/,
    )
  })

  it('sets a strip inside another strip back, with a bar down its edge', () => {
    const componentSource = readFileSync(
      resolve(process.cwd(), 'src/base/IconRailSubPanel.vue'),
      'utf8',
    )
    expect(componentSource).toMatch(
      /\.icon-rail-sub-panel \.icon-rail-sub-panel\s*\{[^}]*background:\s*color-mix\([^;]*var\(--rail-bg\)/,
    )
    expect(componentSource).toMatch(
      /\.icon-rail-sub-panel \.icon-rail-sub-panel::before\s*\{[^}]*pointer-events:\s*none/,
    )
  })

  it('hides hover tooltips of its sub-buttons on touch screens', () => {
    const componentSource = readFileSync(
      resolve(process.cwd(), 'src/base/IconRailSubPanel.vue'),
      'utf8',
    )
    expect(componentSource).toMatch(
      /@media \(max-width: 768px\)\s*\{\s*:slotted\(\[data-tooltip\]\)::before\s*\{\s*display:\s*none/,
    )
  })

  it('has no accessibility violations', async () => {
    const wrapper = mountPanel()
    expect(await axe(wrapper.html())).toHaveNoViolations()
  })
})
