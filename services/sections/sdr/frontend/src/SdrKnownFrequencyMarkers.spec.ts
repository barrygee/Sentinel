import { afterEach, describe, expect, it } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SdrKnownFrequencyMarkers from './SdrKnownFrequencyMarkers.vue'
import type { KnownFreqMarker } from './composables/useKnownFrequencyMarkers'

enableAutoUnmount(afterEach)

const SINGLE: KnownFreqMarker = {
  key: '1',
  kind: 'dot',
  leftPct: 20,
  spanPct: 0,
  count: 1,
  label: 'Tower',
  popoverLines: ['Tower'],
  members: [{ id: '1', label: 'Tower', frequencyHz: 118_500_000 }],
  tunedLabel: null,
  tunedFraction: 0.5,
}
const STACKED: KnownFreqMarker = {
  key: '2-3',
  kind: 'dot',
  leftPct: 70,
  spanPct: 0,
  count: 2,
  label: 'Ground, Approach',
  popoverLines: ['Ground', 'Approach'],
  members: [
    { id: '2', label: 'Ground', frequencyHz: 121_800_000 },
    { id: '3', label: 'Approach', frequencyHz: 121_800_000 },
  ],
  tunedLabel: null,
  tunedFraction: 0.5,
}
const RUN: KnownFreqMarker = {
  key: '4-5-6',
  kind: 'run',
  leftPct: 40,
  spanPct: 12.5,
  count: 3,
  label: 'PMR446 Ch 1–3',
  popoverLines: ['PMR446 Ch 1–3'],
  members: [
    { id: '4', label: 'PMR446 Ch 1', frequencyHz: 446_006_250 },
    { id: '5', label: 'PMR446 Ch 2', frequencyHz: 446_018_750 },
    { id: '6', label: 'PMR446 Ch 3', frequencyHz: 446_031_250 },
  ],
  tunedLabel: null,
  tunedFraction: 0.5,
}

function mountMarkers(
  options: {
    markers?: KnownFreqMarker[]
    openKey?: string | null
    shownKeys?: string[]
  } = {},
) {
  const shownKeys = options.shownKeys ?? []
  return mount(SdrKnownFrequencyMarkers, {
    props: {
      markers: options.markers ?? [SINGLE, STACKED],
      openKey: options.openKey ?? null,
      isPopoverShown: (key: string) => shownKeys.includes(key),
      overlayStyle: { left: '56px', top: '19px' },
    },
    attachTo: document.body,
  })
}

describe('SdrKnownFrequencyMarkers — layout', () => {
  it('covers the data box and places each marker by percentage', () => {
    const wrapper = mountMarkers()
    expect(wrapper.find('.sdr-wf-known-overlay').attributes('style')).toContain('left: 56px')
    const markers = wrapper.findAll('.sdr-wf-known-marker')
    expect(markers).toHaveLength(2)
    expect(markers[0]!.attributes('style')).toContain('left: 20%')
    expect(markers[1]!.attributes('style')).toContain('left: 70%')
  })

  it('names each marker after its summarised names', () => {
    const dots = mountMarkers().findAll('button')
    expect(dots[0]!.attributes('aria-label')).toBe('Tower')
    expect(dots[1]!.attributes('aria-label')).toBe('Ground, Approach')
  })

  it('badges only a dot standing for several frequencies with its count', () => {
    const markers = mountMarkers().findAll('.sdr-wf-known-marker')
    expect(markers[0]!.find('.sdr-wf-known-marker-badge').exists()).toBe(false)
    expect(markers[1]!.find('.sdr-wf-known-marker-badge').text()).toBe('2')
  })

  it('draws a dot as one glyph, centred on its frequency, with no run styling', () => {
    const marker = mountMarkers({ markers: [SINGLE] }).find('.sdr-wf-known-marker')
    expect(marker.classes()).not.toContain('sdr-wf-known-marker--run')
    expect(marker.findAll('.sdr-wf-known-dot')).toHaveLength(1)
    expect(marker.find('.sdr-wf-known-marker-run-dots').exists()).toBe(false)
    expect(marker.attributes('style')).not.toContain('width')
  })

  it('stretches a run from its first frequency to its last, plus a button width', () => {
    const marker = mountMarkers({ markers: [RUN] }).find('.sdr-wf-known-marker')
    expect(marker.classes()).toContain('sdr-wf-known-marker--run')
    const style = marker.attributes('style')
    expect(style).toContain('left: 40%')
    expect(style).toContain('width: calc(12.5% + var(--sdr-wf-known-target))')
    expect(style).toContain('--sdr-wf-known-tuned-fraction: 0.5')
  })

  it('draws a run as a dot at each end with the dotted line between, and no badge', () => {
    const button = mountMarkers({ markers: [RUN] }).find('button')
    const parts = button.element.children
    expect(parts).toHaveLength(3)
    expect(parts[0]!.classList.contains('sdr-wf-known-dot')).toBe(true)
    expect(parts[1]!.classList.contains('sdr-wf-known-marker-run-dots')).toBe(true)
    expect(parts[1]!.getAttribute('aria-hidden')).toBe('true')
    expect(parts[2]!.classList.contains('sdr-wf-known-dot')).toBe(true)
    expect(button.find('.sdr-wf-known-marker-badge').exists()).toBe(false)
    expect(button.attributes('aria-label')).toBe('PMR446 Ch 1–3')
  })

  it("passes where a run's tuned member sits along it to its tag", () => {
    const marker = mountMarkers({
      markers: [{ ...RUN, tunedLabel: 'PMR446 Ch 2', tunedFraction: 0.25 }],
    }).find('.sdr-wf-known-marker')
    expect(marker.attributes('style')).toContain('--sdr-wf-known-tuned-fraction: 0.25')
    expect(marker.find('.sdr-wf-known-marker-tag').text()).toBe('PMR446 Ch 2')
  })
})

describe('SdrKnownFrequencyMarkers — open and tuned state', () => {
  it('marks only the clicked-open marker open and expanded', () => {
    const wrapper = mountMarkers({ openKey: '2-3' })
    const markers = wrapper.findAll('.sdr-wf-known-marker')
    expect(markers[0]!.classes()).not.toContain('sdr-wf-known-marker--open')
    expect(markers[1]!.classes()).toContain('sdr-wf-known-marker--open')
    expect(markers[0]!.find('button').attributes('aria-expanded')).toBe('false')
    expect(markers[1]!.find('button').attributes('aria-expanded')).toBe('true')
  })

  it('tags the tuned marker with its name while its popover is hidden', () => {
    const wrapper = mountMarkers({ markers: [{ ...SINGLE, tunedLabel: 'Tower' }, STACKED] })
    const markers = wrapper.findAll('.sdr-wf-known-marker')
    expect(markers[0]!.classes()).toContain('sdr-wf-known-marker--tuned')
    expect(markers[0]!.find('.sdr-wf-known-marker-tag').text()).toBe('Tower')
    expect(markers[1]!.classes()).not.toContain('sdr-wf-known-marker--tuned')
    expect(markers[1]!.find('.sdr-wf-known-marker-tag').exists()).toBe(false)
  })

  it('swaps the tag for the popover when the tuned marker is shown', () => {
    const wrapper = mountMarkers({
      markers: [{ ...SINGLE, tunedLabel: 'Tower' }],
      shownKeys: ['1'],
    })
    expect(wrapper.find('.sdr-wf-known-marker-tag').exists()).toBe(false)
    expect(wrapper.find('[role="tooltip"]').text()).toBe('Tower')
  })

  it("lists each of the marker's popover lines", () => {
    const wrapper = mountMarkers({ shownKeys: ['2-3'] })
    const popovers = wrapper.findAll('[role="tooltip"]')
    expect(popovers).toHaveLength(1)
    expect(
      popovers[0]!.findAll('.sdr-wf-known-marker-pop-line').map((line) => line.text()),
    ).toEqual(['Ground', 'Approach'])
  })

  it("shows a run's summarised channel ranges in its popover", () => {
    const wrapper = mountMarkers({
      markers: [{ ...RUN, popoverLines: ['Digital PMR446 Ch 1–32', 'PMR446 Ch 1–16'] }],
      shownKeys: ['4-5-6'],
    })
    expect(wrapper.findAll('.sdr-wf-known-marker-pop-line').map((line) => line.text())).toEqual([
      'Digital PMR446 Ch 1–32',
      'PMR446 Ch 1–16',
    ])
  })
})

describe('SdrKnownFrequencyMarkers — events', () => {
  it('reports a click as a toggle of that marker', async () => {
    const wrapper = mountMarkers()
    await wrapper.findAll('button')[1]!.trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([['2-3']])
  })

  it('reports pointer enter with the event and pointer leave with the key', async () => {
    const wrapper = mountMarkers()
    const dot = wrapper.findAll('button')[0]!
    await dot.trigger('pointerenter')
    await dot.trigger('pointerleave')
    const entered = wrapper.emitted('pointerEnter')!
    expect(entered).toHaveLength(1)
    expect(entered[0]![0]).toBeInstanceOf(Event)
    expect((entered[0]![0] as Event).type).toBe('pointerenter')
    expect(entered[0]![1]).toBe('1')
    expect(wrapper.emitted('pointerLeave')).toEqual([['1']])
  })
})

describe('SdrKnownFrequencyMarkers — accessibility', () => {
  it('has no axe violations closed, open and tuned', async () => {
    const wrapper = mountMarkers({
      markers: [{ ...SINGLE, tunedLabel: 'Tower' }, STACKED],
      openKey: '2-3',
      shownKeys: ['2-3'],
    })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })

  it('has no axe violations for a tuned run with its popover open', async () => {
    const wrapper = mountMarkers({
      markers: [{ ...RUN, tunedLabel: 'PMR446 Ch 2', tunedFraction: 0.5 }, SINGLE],
      openKey: '4-5-6',
      shownKeys: ['4-5-6'],
    })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
  })
})
