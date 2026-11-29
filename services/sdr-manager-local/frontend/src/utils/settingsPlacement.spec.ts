import { afterEach, describe, expect, it } from 'vitest'
import { getSignInPlace, isLocationOnSamePage, setSettingsPlacement } from './settingsPlacement'

describe('settingsPlacement', () => {
  afterEach(() => {
    setSettingsPlacement({ signInPlace: 'SDR Manager Password', locationOnSamePage: false })
  })

  it('starts as the full app lays App Settings out: sign in on the password card, Location elsewhere', () => {
    expect(getSignInPlace()).toBe('SDR Manager Password')
    expect(isLocationOnSamePage()).toBe(false)
  })

  it('keeps what the registration records', () => {
    setSettingsPlacement({ signInPlace: 'SDRs on This Machine', locationOnSamePage: true })
    expect(getSignInPlace()).toBe('SDRs on This Machine')
    expect(isLocationOnSamePage()).toBe(true)
  })
})
