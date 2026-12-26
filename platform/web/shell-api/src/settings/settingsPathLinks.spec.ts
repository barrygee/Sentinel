import { describe, it, expect } from 'vitest'
import { splitSettingsPaths } from './settingsPathLinks'
import type { SettingsSection } from '@sentinel/shell-api/shell/settingsRegistry'

/**
 * Finding the "Settings → SECTION …" paths in a notice, so each can become a
 * link. The path must stop where the sentence carries on, and a path to a
 * page that isn't registered must stay plain text rather than link nowhere.
 */

const SECTIONS: SettingsSection[] = [
  { key: 'app', label: 'App Settings', order: 0, domain: false },
  { key: 'air', label: 'AIR', order: 10, domain: true },
  { key: 'sea', label: 'SEA', order: 30, domain: true },
  { key: 'comms', label: 'COMMS', order: 40, domain: true },
]

describe('splitSettingsPaths', () => {
  it('returns the whole message as one plain part when it names no path', () => {
    expect(splitSettingsPaths('Can’t reach the KISS TNC.', SECTIONS)).toEqual([
      { kind: 'text', text: 'Can’t reach the KISS TNC.' },
    ])
  })

  it('returns no parts for an empty message', () => {
    expect(splitSettingsPaths('', SECTIONS)).toEqual([])
  })

  it('links an arrow path, stopping at the full stop', () => {
    expect(
      splitSettingsPaths(
        'No SDR Manager device is set as the ADS-B source. Choose one in Settings → AIR.',
        SECTIONS,
      ),
    ).toEqual([
      {
        kind: 'text',
        text: 'No SDR Manager device is set as the ADS-B source. Choose one in ',
      },
      { kind: 'settings-path', text: 'Settings → AIR', sectionKey: 'air' },
      { kind: 'text', text: '.' },
    ])
  })

  it('links a multi-step › path to its first step’s section, and every path in the message', () => {
    const parts = splitSettingsPaths(
      "Set this machine's location under Settings › App Settings › NAME & LOCATION, or choose a receiver under Settings › COMMS › APRS SDR.",
      SECTIONS,
    )
    expect(parts.filter((part) => part.kind === 'settings-path')).toEqual([
      {
        kind: 'settings-path',
        text: 'Settings › App Settings › NAME & LOCATION',
        sectionKey: 'app',
        page: 'NAME & LOCATION',
      },
      {
        kind: 'settings-path',
        text: 'Settings › COMMS › APRS SDR',
        sectionKey: 'comms',
        page: 'APRS SDR',
      },
    ])
    // Nothing is lost or duplicated between the parts.
    expect(parts.map((part) => part.text).join('')).toBe(
      "Set this machine's location under Settings › App Settings › NAME & LOCATION, or choose a receiver under Settings › COMMS › APRS SDR.",
    )
  })

  it('gives the second step as the page, however many follow it', () => {
    const [part] = splitSettingsPaths('Settings › COMMS › MESH › Transmit', SECTIONS)
    expect(part).toMatchObject({ sectionKey: 'comms', page: 'MESH' })
  })

  it('stops before a dash that carries the sentence on', () => {
    const parts = splitSettingsPaths(
      'Check the key under Settings › SEA › AIS Data API Key — it is retried once an hour.',
      SECTIONS,
    )
    expect(parts[1]).toEqual({
      kind: 'settings-path',
      text: 'Settings › SEA › AIS Data API Key',
      sectionKey: 'sea',
      page: 'AIS Data API Key',
    })
  })

  it('stops before a word that carries the sentence on', () => {
    const parts = splitSettingsPaths(
      'Choose the receiver under Settings › SEA › AIS SDR to continue.',
      SECTIONS,
    )
    expect(parts[1]).toEqual({
      kind: 'settings-path',
      text: 'Settings › SEA › AIS SDR',
      sectionKey: 'sea',
      page: 'AIS SDR',
    })
    expect(parts[2]).toEqual({ kind: 'text', text: ' to continue.' })
  })

  it('links a path that ends the message with no punctuation', () => {
    expect(splitSettingsPaths('Open Settings → COMMS', SECTIONS)).toEqual([
      { kind: 'text', text: 'Open ' },
      { kind: 'settings-path', text: 'Settings → COMMS', sectionKey: 'comms' },
    ])
  })

  it('adds no empty text part when the message starts with a path', () => {
    expect(splitSettingsPaths('Settings → AIR, then choose the radio.', SECTIONS)).toEqual([
      { kind: 'settings-path', text: 'Settings → AIR', sectionKey: 'air' },
      { kind: 'text', text: ', then choose the radio.' },
    ])
  })

  it('matches the section label whatever its case', () => {
    expect(splitSettingsPaths('See Settings → Sea.', SECTIONS)[1]).toEqual({
      kind: 'settings-path',
      text: 'Settings → Sea',
      sectionKey: 'sea',
    })
  })

  it('leaves a path to an unregistered page as plain text', () => {
    const message = 'Check its console password in Settings → SDR Manager.'
    expect(splitSettingsPaths(message, SECTIONS)).toEqual([{ kind: 'text', text: message }])
  })

  it('does not treat the bare word Settings as a path', () => {
    const message = 'Open Settings to choose one.'
    expect(splitSettingsPaths(message, SECTIONS)).toEqual([{ kind: 'text', text: message }])
  })

  it('links nothing when no sections are registered', () => {
    const message = 'Choose one in Settings → AIR.'
    expect(splitSettingsPaths(message, [])).toEqual([{ kind: 'text', text: message }])
  })
})
