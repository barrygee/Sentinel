import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'

/**
 * Every section and platform remote of the suite, loaded and registered as
 * `loadSections` does at boot. Each package's own spec covers what it
 * registers; this proves the list generated from `sentinel-app.json` finds all
 * five mounted sections, and that they share one set of registries.
 *
 * The real views are stubbed: five MapLibre maps are heavy, and not under test.
 */
vi.mock('@sentinel/section-air/AirView.vue', () => ({ default: { name: 'AirView' } }))
vi.mock('@sentinel/section-space/SpaceView.vue', () => ({ default: { name: 'SpaceView' } }))
vi.mock('@sentinel/section-sea/SeaView.vue', () => ({ default: { name: 'SeaView' } }))
vi.mock('@sentinel/section-comms/CommsView.vue', () => ({ default: { name: 'CommsView' } }))
vi.mock('@sentinel/section-sdr/SdrView.vue', () => ({ default: { name: 'SdrView' } }))
vi.mock('@sentinel/section-sdr/SdrTabPanel.vue', () => ({ default: { name: 'SdrTabPanel' } }))

const SECTIONS_IN_NAV_ORDER = ['air', 'space', 'sea', 'comms', 'sdr']

describe('the suite registers all five sections', () => {
  it('with the shell, in nav order, and both radio capabilities', async () => {
    const { sectionSources } = await import('@/shell/sections')
    const { getRegisteredSections, getPersistentRadioPaneLoader } =
      await import('@sentinel/shell-api/shell/sectionRegistry')
    const { getCapability } = await import('@sentinel/shell-api/shell/capabilities')
    const pinia = createPinia()
    setActivePinia(pinia)

    const sources = await sectionSources()
    for (const source of sources) (await source.load()).default({ pinia })

    expect(sources.map((source) => source.id)).toEqual([
      ...SECTIONS_IN_NAV_ORDER,
      'radio',
      'sdr-manager-local',
      'sdr-manager-remote',
    ])
    expect(getRegisteredSections().map((section) => section.id)).toEqual(SECTIONS_IN_NAV_ORDER)
    const { default: SdrTabPanel } = await import('@sentinel/section-sdr/SdrTabPanel.vue')
    expect((await getPersistentRadioPaneLoader()!()).default).toBe(SdrTabPanel)
    // `receivers` is the radio hub's; `listening` the SDR section's, which the other sections use when it is there.
    expect(getCapability('receivers')).toBeDefined()
    expect(getCapability('listening')).toBeDefined()
  })
})
