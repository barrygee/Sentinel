/**
 * Shared APRS presentation constants for the Comms domain.
 *
 * APRS map labels are deliberately monochrome — white glyph and text on the
 * pill's black, with the symbol chip in the app's standard grey. The Air domain
 * uses colour to carry meaning (lime for military, blue for civil, red for an
 * emergency squawk), so leaving Comms uncoloured keeps colour meaningful rather
 * than decorative. Contrast is 21:1 for the text and 13:1 for the chip.
 */

import { DARK_COUNT_RING } from '@sentinel/map-kit/map-cluster/mapCluster'

/** Glyph and text colour for APRS station labels on the map. */
export const APRS_ACCENT_COLOR = '#ffffff'

/**
 * Fill behind the APRS symbol icon and its type chip.
 *
 * The same charcoal as the sidebar list the stations are listed in
 * (`#map-sidebar` in `MapSidebar.vue`, painted with `--panel-bg` = the dark
 * theme's `--canvas-rgb`), so a label and its row read as one surface.
 * Duplicated as a hex rather than read from the custom property because marker
 * elements are handed to MapLibre and live outside the Vue tree;
 * `aprs.spec.ts` guards the two staying in step.
 *
 * Still the dark value in both themes: map-marker colours are overlay work,
 * retuned for the light basemap alongside the other `IControl` palettes.
 */
export const APRS_BADGE_BACKGROUND = '#15171d'

/** Fill of a count marker's centre — black, as the labels' own background is,
 *  so a group reads as part of the same set as the labels it stands in for. */
export const APRS_COUNT_FILL = '#000000'

/**
 * Ring around every Comms count marker — APRS stations and repeaters alike.
 *
 * The dark ring SDR host site groups use, so every group on the Comms map reads
 * as one kind of thing whatever it stands in for: black centre, dark ring,
 * white count. Semitransparent, so a group lets the map through rather than
 * blanking out the ground it covers.
 */
export const COMMS_COUNT_RING = DARK_COUNT_RING
