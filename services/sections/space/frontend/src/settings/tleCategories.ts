/** The categories an imported TLE list can be filed under, as both TLE import cards offer them. */
export const TLE_CATEGORIES = [
  { value: 'active', label: 'All Active (no category)' },
  { value: 'space_station', label: 'Space Stations' },
  { value: 'amateur', label: 'Amateur Radio' },
  { value: 'weather', label: 'Weather' },
  { value: 'military', label: 'Military' },
  { value: 'navigation', label: 'Navigation (GNSS)' },
  { value: 'science', label: 'Science' },
  { value: 'cubesat', label: 'CubeSats' },
  { value: 'unknown', label: 'Unknown' },
]

/**
 * Where the Data Source card downloads each category from, unless the operator has set their own
 * URL for it (`space.tleSourceUrls`).
 * Only ever requested when they click UPDATE TLE: nothing fetches these in the background.
 */
export const TLE_CATEGORY_URLS: Record<string, string> = {
  space_station: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
  amateur: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=amateur&FORMAT=tle',
  weather: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle',
  military: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=military&FORMAT=tle',
  navigation: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=gnss&FORMAT=tle',
  science: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=science&FORMAT=tle',
  cubesat: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=cubesat&FORMAT=tle',
  active: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle',
  unknown: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle',
}
