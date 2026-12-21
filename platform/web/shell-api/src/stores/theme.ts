import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { getNamespace } from '@sentinel/shell-api/services/settingsApi'
import { usePersistedRef } from '@sentinel/shell-api/stores/_persist'

/**
 * The interface palette. Dark is the operational
 * default — Sentinel is built to be read in a darkened room — and light exists
 * for daylight and projector use.
 */
export type AppTheme = 'dark' | 'light'

/**
 * The basemap's palette: dark, light in OpenStreetMap's default colours, or
 * night — a near-black basemap with the whole page drawn in red only, so an
 * operator in the dark keeps their dark adaptation (the eye's rods barely
 * respond to long-wavelength light). Night is a map palette rather than a
 * setting of its own because it is chosen for the same reason as the others,
 * the light in the room, and because a light basemap turned red would glare.
 * Mint is dark in neutral greys with a sage accent, for the maps and the
 * interface alike (its palette in template.css is keyed on it too).
 * (A former option, COLOUR, was folded into LIGHT; see
 * `migrateRetiredMapTheme`.)
 */
export type MapTheme = 'dark' | 'light' | 'night' | 'mint'

/** The palette that replaced the retired COLOUR map. */
const RETIRED_COLOUR_THEME: MapTheme = 'light'

const MAP_LS_KEY = 'sentinel_map_theme'

/**
 * The theme until the operator picks one. The pre-paint script in `index.html`
 * and `backend/default_config.json` name the same one.
 */
const DEFAULT_MAP_THEME: MapTheme = 'mint'

/**
 * The interface palette. Fixed: Sentinel's panels, rails and chrome are read
 * in a darkened room, and the light build that briefly existed was dropped
 * rather than kept as a setting nobody wanted. The token layer it was built
 * on stays (`.theme-light`, now used by no page), so re-introducing the
 * choice is a control away. Settings and the guide follow this palette and
 * the map style's NIGHT red; they no longer have a dark / light toggle.
 */
const INTERFACE_THEME: AppTheme = 'dark'

function isAppTheme(candidate: unknown): candidate is AppTheme {
  return candidate === 'dark' || candidate === 'light'
}

function isMapTheme(candidate: unknown): candidate is MapTheme {
  return isAppTheme(candidate) || candidate === 'night' || candidate === 'mint'
}

/**
 * COLOUR was renamed LIGHT (and the old light map removed), so a stored or
 * configured "colour" means today's LIGHT — not an unknown value that would
 * drop the operator back to the default map.
 */
function normaliseMapTheme(candidate: unknown): unknown {
  return candidate === 'colour' ? RETIRED_COLOUR_THEME : candidate
}

/** Rewrite a persisted "colour" choice before the store reads it. */
function migrateRetiredMapTheme(): void {
  try {
    const raw = localStorage.getItem(MAP_LS_KEY)
    if (raw !== null && JSON.parse(raw) === 'colour') {
      localStorage.setItem(MAP_LS_KEY, JSON.stringify(RETIRED_COLOUR_THEME))
    }
  } catch {}
}

/**
 * Publish the theme as `<html data-theme="…">`, which is what the stylesheets
 * key their light-palette overrides off. An attribute rather than a class so
 * the same hook works from CSS, from a Playwright selector, and from the
 * pre-paint script in `index.html` that sets it before Vue has booted.
 */
function applyThemeAttribute(theme: AppTheme): void {
  document.documentElement.dataset.theme = theme
}

/**
 * The same for the map, as `<html data-map-theme="…">`. Map overlays are drawn
 * by class-based `IControl`s that cannot read a store, so they read this
 * attribute (see `utils/mapTheme.ts`) exactly as the stylesheets read the
 * interface one. `night` also turns the whole page red: the NIGHT palette
 * and red layer in template.css are keyed on it, and so is MINT's palette.
 */
function applyMapThemeAttribute(theme: MapTheme): void {
  document.documentElement.dataset.mapTheme = theme
}

/**
 * Point the page's icon and manifest links (`index.html`) at the theme's set,
 * so the browser tab matches and so does the icon the system copies when
 * Sentinel is added to a Home Screen or Dock. An icon already added keeps the
 * theme it was added in: the system never asks for it again.
 */
function applyThemeIcons(theme: MapTheme): void {
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[data-theme-icon]')) {
    link.setAttribute('href', `/assets/app-icons/${theme}/${link.dataset.themeIcon}`)
  }
}

/** Show `theme` everywhere the page itself has to change. */
function publishMapTheme(theme: MapTheme): void {
  applyMapThemeAttribute(theme)
  applyThemeIcons(theme)
}

/**
 * Cross-cutting appearance state: the INTERFACE palette and the MAP's, which
 * are set independently. A dark map under a light interface is the common
 * pairing — the basemap is dimmed ground for the overlays either way, while
 * the panels around it are read at length.
 *
 * Held in its own store rather than on `app` because every domain map, the
 * settings panel and the pre-paint script all read it, and none of them are
 * app-wide concerns of that kind.
 */
export const useThemeStore = defineStore('theme', () => {
  const theme = ref<AppTheme>(INTERFACE_THEME)
  migrateRetiredMapTheme()
  const mapTheme = usePersistedRef<MapTheme>(MAP_LS_KEY, DEFAULT_MAP_THEME, isMapTheme)

  // The pre-paint script in index.html has normally set these already;
  // re-apply so the attributes are still correct when the store is created in
  // a test or any other context that never ran that script.
  applyThemeAttribute(theme.value)
  publishMapTheme(mapTheme.value)
  // Synchronous, so a control that switches the theme and rebuilds its layers
  // in the same tick reads the new value. A queued watcher used to be flushed
  // by any app mount; since Vue 3.5.44 a mount flushes only its own jobs.
  watch(mapTheme, publishMapTheme, { flush: 'sync' })

  /** Switch the basemap palette. The persisted write is the control's to stage. */
  function setMapTheme(next: MapTheme): void {
    mapTheme.value = next
  }

  /**
   * Boolean face of `setMapTheme`, kept for the older config flag
   * (`app.lightMapTheme`) that some installs still have.
   */
  function setLightMapTheme(light: boolean): void {
    setMapTheme(light ? 'light' : 'dark')
  }

  /**
   * Adopt `app.lightMapTheme`. A missing value is ignored rather than treated
   * as dark: a config written before the split has no map key, and falling
   * back would flip the basemap out from under an operator whose interface is
   * light. localStorage's seeded value stands until the control writes one.
   */
  function hydrateLightMapTheme(remote: unknown): void {
    if (typeof remote === 'boolean') setLightMapTheme(remote)
  }

  /**
   * Adopt `app.mapTheme`, the value the control writes now (a retired
   * "colour" reads as LIGHT). Falls back to the older boolean
   * `app.lightMapTheme` so an old config still restores the palette it
   * recorded; anything else (including a missing key) leaves the local value
   * alone.
   */
  function hydrateMapTheme(remote: unknown, legacyLightFlag?: unknown): void {
    const normalised = normaliseMapTheme(remote)
    if (isMapTheme(normalised)) {
      setMapTheme(normalised)
      return
    }
    hydrateLightMapTheme(legacyLightFlag)
  }

  /** Re-read the basemap palette, preferring `app.mapTheme` over the flag. */
  async function hydrateMapThemeFromDb(): Promise<void> {
    const data = await getNamespace('app')
    if (!data) return
    hydrateMapTheme(data.mapTheme, data.lightMapTheme)
  }

  return {
    theme,
    mapTheme,
    setMapTheme,
    setLightMapTheme,
    hydrateLightMapTheme,
    hydrateMapTheme,
    hydrateMapThemeFromDb,
  }
})
