/**
 * The page's own address. A function rather than `window.location` read in
 * place so a spec can stand in an HTTPS page: jsdom's `location` can't be
 * replaced.
 */
export function pageLocation(): Location {
  return window.location
}

/**
 * Whether this page was opened over HTTPS, so what is typed into it is
 * encrypted. `location` defaults to the page's own; a spec passes another.
 */
export function isPageEncrypted(location: Pick<Location, 'protocol'> = pageLocation()): boolean {
  return location.protocol === 'https:'
}
