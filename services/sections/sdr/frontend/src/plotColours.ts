import type { MapTheme } from '@sentinel/shell-api/stores/theme'

/** What the spectrum and waterfall draw on their canvases, which can't read a CSS variable. */
export interface PlotColours {
  /** The ground behind both plots; the same as the page's `--instrument-bg`. */
  background: string
  /** The spectrum line and the tuned-passband shading. */
  trace: string
  /** The wash under the spectrum line. */
  traceFill: string
}

const DEFAULT_COLOURS: PlotColours = {
  background: '#0a0d14',
  trace: '#00aaff',
  traceFill: 'rgba(0,170,255,0.14)',
}

const GREEN_CAMO_COLOURS: PlotColours = {
  background: '#0e110b',
  trace: '#8db39c',
  traceFill: 'rgba(141,179,156,0.14)',
}

/**
 * The plot colours for the theme the page shows now, from `<html data-map-theme>`.
 * Read when the plots are built: `SdrView` rebuilds them when the theme changes.
 */
export function plotColours(): PlotColours {
  const theme = document.documentElement.dataset.mapTheme as MapTheme | undefined
  return theme === 'green-camo' ? GREEN_CAMO_COLOURS : DEFAULT_COLOURS
}
