import type { MeshPacketKind } from './meshSymbols'

/**
 * The basemap the mesh is drawn on: dark, bright, or `night` for a map shown
 * in a single colour, where packets differ by shape only.
 */
export type MeshGround = 'dark' | 'bright' | 'night'

/** The colours the mesh is drawn in. MapLibre can't read CSS variables, so they live here. */
export interface MeshPalette {
  /** The basemap's own land colour, for the legend to show the symbols on. */
  ground: string
  node: string
  /** The outline that lifts a symbol off the map and the lines under it. */
  outline: string
  link: string
  packets: Readonly<Record<MeshPacketKind, string>>
}

const NIGHT_INK = '#f2f2f2'

export const MESH_PALETTES: Readonly<Record<MeshGround, MeshPalette>> = {
  dark: {
    ground: '#1b1d20',
    node: '#ffffff',
    outline: '#0b0c0e',
    link: '#8fb8d8',
    packets: {
      advert: '#ffd84d',
      channel: '#4dd2ff',
      direct: '#ff8ae0',
      request: '#ffa35c',
      delivery: '#bca6ff',
      trace: '#7ff0a0',
      other: '#dfe3e8',
    },
  },
  bright: {
    ground: '#f2efe9',
    node: '#16191d',
    outline: '#ffffff',
    link: '#2f5673',
    packets: {
      advert: '#7a5600',
      channel: '#005f8a',
      direct: '#a8107a',
      request: '#a83c00',
      delivery: '#5636c0',
      trace: '#0f6b32',
      other: '#454c57',
    },
  },
  night: {
    ground: '#0a0a0a',
    node: NIGHT_INK,
    outline: '#000000',
    link: '#a0a0a0',
    packets: {
      advert: NIGHT_INK,
      channel: NIGHT_INK,
      direct: NIGHT_INK,
      request: NIGHT_INK,
      delivery: NIGHT_INK,
      trace: NIGHT_INK,
      other: NIGHT_INK,
    },
  },
}
