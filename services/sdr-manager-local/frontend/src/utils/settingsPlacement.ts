/**
 * Where this remote's cards and core's sit relative to each other, which
 * depends on the app mode — and only the settings registration (`settings.ts`)
 * knows the mode. It records it here once for the cards that need it.
 */
let signInPlace = 'SDR Manager Password'
let locationOnSamePage = false

/**
 * Records where things sit: the title of the card that holds the sign-in
 * form, and whether core's Location card is on the same page as the SDR list
 * (SDR Manager-only mode's one page) rather than on App Settings.
 */
export function setSettingsPlacement(placement: {
  signInPlace: string
  locationOnSamePage: boolean
}): void {
  signInPlace = placement.signInPlace
  locationOnSamePage = placement.locationOnSamePage
}

/** The title of the card that holds the sign-in form. */
export function getSignInPlace(): string {
  return signInPlace
}

/** Whether core's Location card is on the SDR list's own page. */
export function isLocationOnSamePage(): boolean {
  return locationOnSamePage
}
