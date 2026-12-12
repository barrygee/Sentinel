// The shared sky plot pieces: the az/el → SVG geometry, the empty frame and
// one satellite's track on it.
import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { h } from 'vue'
import SkyPlotFrame from './SkyPlotFrame.vue'
import SkyPlotTrack from './SkyPlotTrack.vue'
import {
  SKY_PLOT_CENTRE,
  SKY_PLOT_HORIZON_RADIUS,
  elevationRadius,
  projectSkyPoint,
  skyTrackPolylinePoints,
} from './skyPlotGeometry'

let wrapper: VueWrapper | null = null

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

/** Rounds a projected point so float noise can't fail a comparison. */
const rounded = ([x, y]: [number, number]): [number, number] => [
  Math.round(x * 10) / 10,
  Math.round(y * 10) / 10,
]

describe('skyPlotGeometry', () => {
  it('puts the zenith at the centre and the horizon on the outer ring', () => {
    expect(elevationRadius(90)).toBe(0)
    expect(elevationRadius(0)).toBe(SKY_PLOT_HORIZON_RADIUS)
    expect(elevationRadius(45)).toBe(SKY_PLOT_HORIZON_RADIUS / 2)
  })

  it('clamps elevations outside 0–90°', () => {
    expect(elevationRadius(-10)).toBe(SKY_PLOT_HORIZON_RADIUS)
    expect(elevationRadius(120)).toBe(0)
  })

  it('draws north up, east right, south down and west left', () => {
    const C = SKY_PLOT_CENTRE
    const R = SKY_PLOT_HORIZON_RADIUS
    expect(rounded(projectSkyPoint({ az: 0, el: 0 }))).toEqual([C, C - R])
    expect(rounded(projectSkyPoint({ az: 90, el: 0 }))).toEqual([C + R, C])
    expect(rounded(projectSkyPoint({ az: 180, el: 0 }))).toEqual([C, C + R])
    expect(rounded(projectSkyPoint({ az: 270, el: 0 }))).toEqual([C - R, C])
    expect(rounded(projectSkyPoint({ az: 123, el: 90 }))).toEqual([C, C])
  })

  it('writes a track as polyline points to one decimal place', () => {
    expect(
      skyTrackPolylinePoints([
        { az: 0, el: 0 },
        { az: 90, el: 45 },
      ]),
    ).toBe('100.0,12.0 144.0,100.0')
    expect(skyTrackPolylinePoints([])).toBe('')
  })
})

describe('SkyPlotFrame', () => {
  it('is an image named by the caller, with three rings, a cross and N/E/S/W', () => {
    wrapper = mount(SkyPlotFrame, {
      props: { accessibleLabel: 'Test plot' },
      slots: { default: () => h('circle', { class: 'test-content' }) },
    })
    const svg = wrapper.get('svg[role="img"]')
    expect(svg.attributes('aria-label')).toBe('Test plot')
    expect(wrapper.findAll('circle.spp-polar-ring')).toHaveLength(3)
    expect(wrapper.findAll('line.spp-polar-axis')).toHaveLength(2)
    expect(wrapper.findAll('text').map((label) => label.text())).toEqual(['N', 'E', 'S', 'W'])
    expect(wrapper.find('circle.test-content').exists()).toBe(true)
  })

  it('has no axe violations', async () => {
    wrapper = mount(SkyPlotFrame, { props: { accessibleLabel: 'Test plot' } })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})

describe('SkyPlotTrack', () => {
  const TRACK = [
    { az: 270, el: 0 },
    { az: 180, el: 40 },
    { az: 90, el: 0 },
  ]

  function mountTrack(props: Record<string, unknown>): VueWrapper {
    return mount(SkyPlotTrack, { props: { track: TRACK, ...props } })
  }

  it('draws the arc with a filled dot at AOS and a ring at LOS', () => {
    wrapper = mountTrack({})
    expect(wrapper.get('polyline.spp-polar-track').attributes('points')).toBe(
      skyTrackPolylinePoints(TRACK),
    )
    const [aosX, aosY] = projectSkyPoint(TRACK[0]!)
    const [losX, losY] = projectSkyPoint(TRACK[2]!)
    expect(wrapper.get('circle.spp-polar-aos').attributes()).toMatchObject({
      cx: String(aosX),
      cy: String(aosY),
    })
    expect(wrapper.get('circle.spp-polar-los').attributes()).toMatchObject({
      cx: String(losX),
      cy: String(losY),
    })
    expect(wrapper.find('circle.spp-polar-sat').exists()).toBe(false)
    expect(wrapper.classes()).not.toContain('spp-polar-group--muted')
  })

  it('shows the live position with a halo when given one', () => {
    wrapper = mountTrack({ live: { az: 180, el: 40 } })
    const [x, y] = projectSkyPoint({ az: 180, el: 40 })
    expect(wrapper.get('circle.spp-polar-sat').attributes()).toMatchObject({
      cx: String(x),
      cy: String(y),
      r: '3.5',
    })
    expect(wrapper.find('circle.spp-polar-sat-halo').exists()).toBe(true)
  })

  it('muted: dim, with no AOS/LOS markers and a small live dot without a halo', () => {
    wrapper = mountTrack({ muted: true, live: { az: 180, el: 40 } })
    expect(wrapper.classes()).toContain('spp-polar-group--muted')
    expect(wrapper.find('polyline.spp-polar-track').exists()).toBe(true)
    expect(wrapper.find('circle.spp-polar-aos').exists()).toBe(false)
    expect(wrapper.find('circle.spp-polar-los').exists()).toBe(false)
    expect(wrapper.find('circle.spp-polar-sat-halo').exists()).toBe(false)
    expect(wrapper.get('circle.spp-polar-sat').attributes('r')).toBe('2.5')
  })

  it('draws nothing for a track of fewer than two points', () => {
    wrapper = mountTrack({ track: [{ az: 0, el: 10 }] })
    expect(wrapper.find('polyline').exists()).toBe(false)
    expect(wrapper.find('circle').exists()).toBe(false)
  })
})
