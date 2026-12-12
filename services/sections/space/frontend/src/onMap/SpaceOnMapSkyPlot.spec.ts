import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SkyPlotTrack from '../skyPlot/SkyPlotTrack.vue'
import type { AccPass } from '../spacePassesUtils'
import { formatPassDate, formatPassTime } from '../utils/satelliteUtils'
import SpaceOnMapSkyPlot, { type SkyPlotSatellite } from './SpaceOnMapSkyPlot.vue'

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function pass(aosUtc: string, maxElevationDeg: number): AccPass {
  const aos = Date.parse(aosUtc)
  return {
    aos_utc: aosUtc,
    los_utc: new Date(aos + 600_000).toISOString(),
    aos_unix_ms: aos,
    los_unix_ms: aos + 600_000,
    duration_s: 600,
    max_elevation_deg: maxElevationDeg,
    max_el_utc: aosUtc,
    sky_track: [
      { az: 270, el: 0 },
      { az: 180, el: maxElevationDeg },
      { az: 90, el: 0 },
    ],
  }
}

const ISS: SkyPlotSatellite = {
  noradId: '25544',
  name: 'ISS (ZARYA)',
  pass: pass('2026-12-08T13:35:00Z', 21.4),
  underWay: true,
  live: { az: 200, el: 15 },
}
const SO50: SkyPlotSatellite = {
  noradId: '27607',
  name: 'SAUDISAT 1C (SO-50)',
  pass: pass('2026-12-08T15:46:00Z', 8),
  underWay: false,
  live: null,
}
const ALTAIR: SkyPlotSatellite = {
  noradId: '61779',
  name: 'ALTAIR (RS65S)',
  pass: pass('2026-12-08T19:51:00Z', 7),
  underWay: false,
  live: null,
}

function mountPlot(
  satellites: SkyPlotSatellite[],
  highlighted: { noradId: string; name: string } | null,
  emptyMessage = 'COMPUTING ARCS…',
): VueWrapper {
  return mount(SpaceOnMapSkyPlot, { props: { satellites, highlighted, emptyMessage } })
}

const title = (): string => wrapper!.get('.space-on-map-sky-plot-title').text()
const tracks = () => wrapper!.findAllComponents(SkyPlotTrack)

describe('SpaceOnMapSkyPlot', () => {
  it('heads the plot with the highlighted satellite’s next pass and its peak', () => {
    wrapper = mountPlot([ISS, SO50], SO50)
    // The date and time follow the runner's locale, as the accordion's plot does.
    const when = `${formatPassDate(SO50.pass.aos_utc)} ${formatPassTime(SO50.pass.aos_utc)}`
    expect(title()).toBe(`SAUDISAT 1C (SO-50) · NEXT PASS · ${when}`)
    expect(wrapper.get('.sat-acc-polar-maxel').text()).toBe('MAX 8°')
  })

  it('says CURRENT PASS while the highlighted satellite’s pass is under way', () => {
    wrapper = mountPlot([ISS, SO50], ISS)
    expect(title()).toMatch(/^ISS \(ZARYA\) · CURRENT PASS · /)
    expect(wrapper.get('.sat-acc-polar-maxel').text()).toBe('MAX 21°')
  })

  it('draws the others muted first and the highlighted one last, on top, unmuted', () => {
    wrapper = mountPlot([ISS, SO50, ALTAIR], SO50)
    expect(tracks().map((track) => [track.props('track'), track.props('muted')])).toEqual([
      [ISS.pass.sky_track, true],
      [ALTAIR.pass.sky_track, true],
      [SO50.pass.sky_track, false],
    ])
  })

  it('passes each satellite’s live position to its track', () => {
    wrapper = mountPlot([ISS, SO50], SO50)
    expect(tracks().map((track) => track.props('live'))).toEqual([ISS.live, null])
  })

  it('a highlighted satellite with no pass: says so, drops MAX and mutes every arc', () => {
    wrapper = mountPlot([ISS, SO50], { noradId: '33591', name: 'NOAA 19' })
    expect(title()).toBe('NOAA 19 · NO UPCOMING PASS')
    expect(wrapper.find('.sat-acc-polar-maxel').exists()).toBe(false)
    expect(tracks().map((track) => track.props('muted'))).toEqual([true, true])
  })

  it('with nothing highlighted, a plain NEXT PASS heading over muted arcs', () => {
    wrapper = mountPlot([ISS], null)
    expect(title()).toBe('NEXT PASS')
    expect(tracks().map((track) => track.props('muted'))).toEqual([true])
  })

  it('shows the caller’s message in place of the plot when there is nothing to draw', () => {
    wrapper = mountPlot(
      [],
      { noradId: '25544', name: 'ISS (ZARYA)' },
      'SET LOCATION TO PLOT PASSES',
    )
    expect(wrapper.find('svg').exists()).toBe(false)
    expect(wrapper.get('.sat-acc-polar-empty').text()).toBe('SET LOCATION TO PLOT PASSES')
  })

  it('draws an empty arc for a pass whose track went missing, rather than failing', () => {
    const { sky_track: _dropped, ...bare } = SO50.pass
    wrapper = mountPlot([{ ...SO50, pass: bare }], SO50)
    expect(tracks()[0]!.props('track')).toEqual([])
    const { sky_track: _alsoDropped, ...bareIss } = ISS.pass
    wrapper.unmount()
    wrapper = mountPlot([{ ...ISS, pass: bareIss }, SO50], SO50)
    expect(tracks()[0]!.props('track')).toEqual([])
  })

  describe('accessible name', () => {
    const label = (): string => wrapper!.get('svg').attributes('aria-label')!

    it('names the highlighted pass, its peak and how many others there are', () => {
      wrapper = mountPlot([ISS, SO50, ALTAIR], ISS)
      expect(label()).toMatch(
        /^Sky plot: ISS \(ZARYA\) · CURRENT PASS · .+, highest 21°, and 2 other satellite passes$/,
      )
    })

    it('says "pass" for a single other, and nothing for none', () => {
      wrapper = mountPlot([ISS, SO50], ISS)
      expect(label()).toMatch(/, and 1 other satellite pass$/)
      wrapper.unmount()
      wrapper = mountPlot([ISS], ISS)
      expect(label()).toMatch(/, highest 21°$/)
    })

    it('without a highlighted arc, names the heading and counts the passes', () => {
      wrapper = mountPlot([ISS, SO50], { noradId: '33591', name: 'NOAA 19' })
      expect(label()).toBe('Sky plot: NOAA 19 · NO UPCOMING PASS, 2 satellite passes')
      wrapper.unmount()
      wrapper = mountPlot([ISS], null)
      expect(label()).toBe('Sky plot: NEXT PASS, 1 satellite pass')
    })
  })

  // The plot always sits inside the FILTER pane's landmark, so the
  // "content outside a landmark" rule doesn't apply to it on its own.
  const NO_REGION_RULE = { rules: { region: { enabled: false } } }

  it('has no axe violations, drawn and empty', async () => {
    wrapper = mountPlot([ISS, SO50], ISS)
    expect(await axe(wrapper.element as HTMLElement, NO_REGION_RULE)).toHaveNoViolations()
    await wrapper.setProps({ satellites: [] })
    expect(await axe(wrapper.element as HTMLElement, NO_REGION_RULE)).toHaveNoViolations()
  })
})
