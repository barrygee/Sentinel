import { describe, expect, it } from 'vitest'
import { APP_SETTINGS_GROUPS, APP_SETTINGS_POSITIONS } from './appSettingsSection'

describe('App Settings positions', () => {
  it('keeps core’s own groups at the default position', () => {
    expect(APP_SETTINGS_POSITIONS.ownGroups).toBe(0)
  })

  it('puts SDR Manager-only mode’s SDR list above everything else', () => {
    expect(APP_SETTINGS_POSITIONS.thisMachineSdrs).toBeLessThan(APP_SETTINGS_POSITIONS.ownGroups)
  })

  it('orders the page: own groups, then ACCESS card by card, then CONFIGURATION and its extras', () => {
    const {
      ownGroups,
      password,
      allowedSentinels,
      secureConnection,
      hotspot,
      backup,
      backupExtras,
    } = APP_SETTINGS_POSITIONS
    const pageOrder = [
      ownGroups,
      password,
      allowedSentinels,
      secureConnection,
      hotspot,
      backup,
      backupExtras,
    ]
    // Strictly increasing: no two cards from different services share a slot,
    // so registration order never decides the page.
    pageOrder.slice(1).forEach((position, index) => {
      expect(position).toBeGreaterThan(pageOrder[index] as number)
    })
  })
})

describe('App Settings groups', () => {
  it('names the three headings the services share', () => {
    expect(APP_SETTINGS_GROUPS).toEqual({
      nameAndLocation: 'NAME & LOCATION',
      access: 'ACCESS',
      backup: 'CONFIGURATION',
    })
  })
})
