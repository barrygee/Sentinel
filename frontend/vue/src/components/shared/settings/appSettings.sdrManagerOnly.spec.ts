import { describe, expect, it, vi } from 'vitest'

// The same stand-ins as settingsCatalogue.spec: these own large sub-trees
// covered by their own specs.
vi.mock('./ExportAllControl.vue', () => ({ default: { name: 'ExportAllControl' } }))
vi.mock('./offline-maps/OfflineMapsSettings.vue', () => ({
  default: { name: 'OfflineMapsSettings' },
}))
// Booted in SDR Manager-only mode: main.ts sets the mode before any boot chunk
// imports appSettings.
vi.mock('@/shell/appMode', () => ({
  getAppMode: () => ({ mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' }),
}))

import { getSettingItems, getSettingsSections } from '@sentinel/shell-api/shell/settingsRegistry'
import './appSettings'

describe('App Settings in SDR Manager-only mode', () => {
  it('registers no App Settings page: that mode has one page', () => {
    expect(getSettingsSections().map((section) => section.key)).not.toContain('app')
  })

  it('puts every core card on Settings › SDR Manager instead', () => {
    const items = getSettingItems()
    expect(items.length).toBeGreaterThan(0)
    for (const item of items) {
      expect(item).toMatchObject({ section: 'sdr-manager', sectionLabel: 'SDR Manager' })
    }
  })

  it('keeps the cards that mode offers, in their groups', () => {
    const offered = getSettingItems()
      .filter((item) => !item.modes || item.modes.includes('sdr-manager-local-only'))
      .map((item) => [item.id, item.groupLabel])
    expect(offered).toEqual([
      ['machine-name', 'NAME & LOCATION'],
      ['location', 'NAME & LOCATION'],
      ['https', 'ACCESS'],
    ])
  })
})
