/**
 * The satellites on the 3D globe, each drawn at its real altitude:
 *  - a marker in the flat map's style, as HTML over the canvas: its glyph
 *    framed by the corner bracket (lime when selected, white while it owns
 *    the track, otherwise black) and its
 *    `.iss-label` name pill, with the height where the map's TRACKING badge sits;
 *  - a dashed drop line from the marker down to the point beneath it, so the
 *    height reads at a glance;
 *  - its orbits (the one flown, now and the next two), at the altitude SGP4
 *    gives for each point. The ones ahead are one line that fades smoothly
 *    from strong to nothing, so there is no visible step between orbits. Only one satellite's orbits show at a time (see
 *    {@link SatelliteLayer.setTrackOwner}): the one the pointer is over, or the
 *    selected one;
 *  - its footprint (the ground it can see) in the flat map's style: a
 *    translucent black fill with a black outline;
 *  - a cone of sight from the satellite down to the footprint's edge, in the
 *    footprint's black but much fainter, so it frames the view without
 *    hiding the ground.
 *
 * Between polls each satellite glides along its predicted orbit
 * (`placeAt`), so it never jumps when the next position lands; the scene
 * redraws for it only when that moves its marker half a pixel or more.
 *
 * A satellite that leaves (another one picked, or taken off the globe) fades
 * out, and one that arrives fades in, over {@link FADE_MS}, so a new pick
 * cross-fades with the old one instead of the old one vanishing mid-turn.
 *
 * Lines use three's wide-line renderer (`Line2`), because plain WebGL lines
 * are always one pixel wide whatever width is asked for. The globe's own depth
 * hides lines behind it; markers on the far side are hidden with the
 * projector's facing test.
 */
import {
  AlwaysStencilFunc,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  KeepStencilOp,
  Mesh,
  MeshBasicMaterial,
  NotEqualStencilFunc,
  ReplaceStencilOp,
  Vector2,
  Vector3,
  type Scene,
} from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { ScreenBox } from './countryLabels'
import { DEGREES_TO_RADIANS, GLOBE_RADIUS, latLonToVector, type LatLon } from './geo'
import {
  EARTH_RADIUS_KM,
  altitudeToHeight,
  placeAt,
  type GlobeOrbit,
  type GlobeSatellite,
  type SatellitePlace,
} from './globeSatellite'
import type { GlobeProjector } from './globeProjector'
import { themeAccentColor } from '@sentinel/map-kit/utils/mapTheme'

/** Every satellite's colour but the selected one's, which takes the theme's accent. */
const OTHER_COLOUR = 0xffffff

/** The selected satellite's colour, as the number three.js takes. */
function activeColour(): number {
  return Number.parseInt(themeAccentColor().slice(1), 16)
}

/** Orbit and drop-line width in CSS pixels: a touch heavier than a hairline. */
const TRACK_WIDTH_PX = 1.6

/**
 * The orbit already flown (index 0, dotted) is quieter than the flat map's
 * 0.35, so it doesn't compete with the passes still to come.
 */
const FLOWN_ORBIT_OPACITY = 0.22

/**
 * The orbits ahead (1-3) start at this opacity and fade smoothly to nothing
 * at the end of the last one (see {@link forwardTrackFade}). The flat map
 * steps down orbit by orbit; on the globe a step shows as the line suddenly
 * looking thinner, so the fade is continuous instead.
 */
const FORWARD_TRACK_OPACITY = 0.8

/**
 * The orbits each satellite draws, all four as on the flat map. Only one
 * satellite's are visible at once, so a hovered satellite's track looks just
 * like the selected one's.
 */
const SHOWN_ORBITS: ReadonlySet<number> = new Set([0, 1, 2, 3])

/**
 * Each wide line gets its own stencil value, so a pixel it covers is drawn
 * once: without it, the overlapping ends of a line's segments draw twice and
 * a translucent line shows a bright dot at every point. Values cycle through
 * the 8-bit stencil buffer's 1-255; two lines that happen to share one only
 * lose a pixel where they cross.
 */
let lastStencilRef = 0
function claimStencilRef(): number {
  lastStencilRef = (lastStencilRef % 255) + 1
  return lastStencilRef
}

/**
 * The opacity multiplier (1 to 0) at each of `pointCount` points along the
 * track ahead: full at the start, easing down through the middle and
 * flattening to nothing at the end (a smoothstep), so the fade has no
 * corner anywhere along it.
 */
export function forwardTrackFade(pointCount: number): number[] {
  if (pointCount < 2) return Array.from({ length: pointCount }, () => 1)
  return Array.from({ length: pointCount }, (_point, index) => {
    const along = index / (pointCount - 1)
    return 1 - along * along * (3 - 2 * along)
  })
}

/**
 * Joins consecutive orbits into one path. Each orbit starts where the one
 * before it ends, so the repeated joining point is dropped.
 */
export function joinOrbits(orbits: ReadonlyArray<readonly Vector3[]>): Vector3[] {
  const joined: Vector3[] = []
  for (const orbit of orbits) joined.push(...(joined.length ? orbit.slice(1) : orbit))
  return joined
}

/**
 * Teaches a wide-line material a per-point opacity: three's `LineMaterial`
 * has per-point colour but no per-point alpha, and building a fade from
 * separate lines leaves a visible step (and a bright dot) at every join.
 * The multiplier comes from the `instanceFadeStart`/`instanceFadeEnd`
 * attributes {@link addFadeAttributes} sets.
 */
function enablePointFade(material: LineMaterial): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      'void main() {',
      'attribute float instanceFadeStart;\nattribute float instanceFadeEnd;\nvarying float vFade;\nvoid main() {\nvFade = ( position.y < 0.5 ) ? instanceFadeStart : instanceFadeEnd;',
    )
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying float vFade;\nvoid main() {')
      .replace(
        'gl_FragColor = vec4( diffuseColor.rgb, alpha );',
        'gl_FragColor = vec4( diffuseColor.rgb, alpha * vFade );',
      )
  }
  // Faded lines compile their own program, not the plain line's cached one.
  material.customProgramCacheKey = () => 'point-fade'
}

/** Gives each segment of `geometry` its two end points' fade multipliers. */
function addFadeAttributes(geometry: LineGeometry, fade: readonly number[]): void {
  const segmentFades = new Float32Array((fade.length - 1) * 2)
  for (let segment = 0; segment < fade.length - 1; segment++) {
    segmentFades[segment * 2] = fade[segment]!
    segmentFades[segment * 2 + 1] = fade[segment + 1]!
  }
  const buffer = new InstancedInterleavedBuffer(segmentFades, 2, 1)
  geometry.setAttribute('instanceFadeStart', new InterleavedBufferAttribute(buffer, 1, 0))
  geometry.setAttribute('instanceFadeEnd', new InterleavedBufferAttribute(buffer, 1, 1))
}

/** How far (px) a marker must have moved since the last render for a satellite's motion to redraw. */
const MOTION_REDRAW_PX = 0.5

/** Longest a leaving satellite waits for the turn to start before fading anyway (ms). */
const MAX_FADE_HOLD_MS = 3000

/** How long a satellite takes to fade in or out (ms). */
const FADE_MS = 600

/** The opacity a material is drawn at when fully shown (fades scale it); every material sets it. */
function baseOpacity(material: MeshBasicMaterial | LineMaterial): number {
  return material.userData.baseOpacity as number
}

/** The flat map's footprint style (SatelliteControl's `iss-footprint` layers). */
const FOOTPRINT_FILL_OPACITY = 0.22
const FOOTPRINT_OUTLINE_WIDTH_PX = 1.2

/**
 * The cone of sight's opacity at the satellite. It fades from there to
 * nothing at the footprint's edge, so it reads as a faint beam rather than a
 * solid shape.
 */
const FOOTPRINT_CONE_OPACITY = 0.3

/** How far above the surface the footprint sits, clear of the map's detail patches. */
const FOOTPRINT_HEIGHT = 0.15

/** Points round the footprint's edge (every 2°, as the backend's ring). */
const FOOTPRINT_SEGMENTS = 180

/**
 * Circles the fill is built from. Enough that each band's flat triangles stay
 * above the surface: a geostationary footprint (81° radius) gives ~3.4° bands,
 * which sag ~0.04 scene units, under FOOTPRINT_HEIGHT.
 */
const FOOTPRINT_FILL_RINGS = 24

/**
 * The marker glyph's size in CSS pixels: the flat map's (a 96 px sprite at
 * pixel ratio 2, drawn at icon-size 0.75). Kept in step with the stage's CSS.
 */
const GLYPH_SIZE_PX = 36

/** How close (CSS pixels) a click must come to a marker to pick it. */
export const SATELLITE_PICK_RADIUS_PX = 18

/** Half the space a marker keeps clear of country names, in CSS pixels. */
const MARKER_CLEARANCE = GLYPH_SIZE_PX / 2

const SATELLITE_GLYPH_SVG =
  `<svg width="${GLYPH_SIZE_PX}" height="${GLYPH_SIZE_PX}" viewBox="0 0 96 96" aria-hidden="true">` +
  '<path d="M48 37 L57 48 L48 59 L39 48 Z" fill="currentColor"/>' +
  '<rect x="20" y="44" width="15" height="8" fill="currentColor" opacity="0.6"/>' +
  '<rect x="61" y="44" width="15" height="8" fill="currentColor" opacity="0.6"/>' +
  '<line x1="48" y1="37" x2="48" y2="27" stroke="currentColor" stroke-width="3" opacity="0.6"/>' +
  '</svg>'

/**
 * The flat map's corner bracket (`createSatBracket`), round every satellite.
 * It is drawn in `currentColor`, so the stage's CSS colours it: lime for the
 * selected satellite, white for the hovered one, black for the rest.
 */
const BRACKET_SVG =
  `<svg width="${GLYPH_SIZE_PX}" height="${GLYPH_SIZE_PX}" viewBox="0 0 96 96" aria-hidden="true">` +
  '<rect x="8" y="8" width="80" height="80" fill="rgba(0,0,0,0.10)"/>' +
  '<path d="M22 8 H8 V22 M74 8 H88 V22 M8 74 V88 H22 M88 74 V88 H74" fill="none" ' +
  'stroke="currentColor" stroke-width="2.5" stroke-linecap="square"/>' +
  '</svg>'

/** The altitude as the label shows it: whole kilometres, grouped. */
export function formatAltitude(altKm: number): string {
  return `${Math.round(altKm).toLocaleString('en-GB')} KM`
}

/** The angular radius (radians) of the ground a satellite at `altKm` can see. */
function footprintAngularRadius(altKm: number): number {
  return Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + Math.max(0, altKm)))
}

/** The point `distance` radians from `centre` along `bearing` (radians from north). */
function pointAlongBearing(centre: LatLon, distance: number, bearing: number): LatLon {
  const lat = centre.lat * DEGREES_TO_RADIANS
  const lon = centre.lon * DEGREES_TO_RADIANS
  const pointLat = Math.asin(
    Math.sin(lat) * Math.cos(distance) + Math.cos(lat) * Math.sin(distance) * Math.cos(bearing),
  )
  const pointLon =
    lon +
    Math.atan2(
      Math.sin(bearing) * Math.sin(distance) * Math.cos(lat),
      Math.cos(distance) - Math.sin(lat) * Math.sin(pointLat),
    )
  return { lat: pointLat / DEGREES_TO_RADIANS, lon: pointLon / DEGREES_TO_RADIANS }
}

/** One circle round `centre` at `distance` radians, `FOOTPRINT_SEGMENTS + 1` points (closed). */
function circleAround(centre: LatLon, distance: number): LatLon[] {
  const ring: LatLon[] = []
  for (let step = 0; step <= FOOTPRINT_SEGMENTS; step++) {
    ring.push(pointAlongBearing(centre, distance, (step / FOOTPRINT_SEGMENTS) * 2 * Math.PI))
  }
  return ring
}

/**
 * The edge of the ground a satellite can see: the circle of angular radius
 * arccos(Re / (Re + h)) round the point beneath it, the backend's footprint
 * formula, as `FOOTPRINT_SEGMENTS + 1` points (the last closes the ring).
 */
export function footprintRing(centre: LatLon, altKm: number): LatLon[] {
  return circleAround(centre, footprintAngularRadius(altKm))
}

/**
 * The footprint as concentric circles from the centre out to its edge (the
 * last is `footprintRing`). The fill is a mesh across them, so it follows the
 * sphere: one flat fan from centre to edge would cut a chord under the curved
 * surface, and the globe would hide everything but a band at the rim.
 */
export function footprintRings(centre: LatLon, altKm: number): LatLon[][] {
  const radius = footprintAngularRadius(altKm)
  const rings: LatLon[][] = []
  for (let ring = 1; ring <= FOOTPRINT_FILL_RINGS; ring++) {
    rings.push(circleAround(centre, (ring / FOOTPRINT_FILL_RINGS) * radius))
  }
  return rings
}

/** One satellite's scene objects and its HTML marker. */
interface DrawnSatellite {
  satellite: GlobeSatellite
  /** Where it is now (moved every frame along its path). */
  place: SatellitePlace
  position: Vector3
  /** Where it was when drawn: the drop line and footprint were built round this. */
  drawnPosition: Vector3
  group: Group
  orbitLines: Line2[]
  /** The drop line and footprint, turned round the globe's centre to follow the satellite. */
  follower: Group
  /** The footprint's fill, outline and cone of sight (shown and hidden together). */
  footprint: Group
  /** Its marker's screen point at the last render, or null when it was out of sight. */
  lastScreen: { x: number; y: number } | null
  marker: HTMLDivElement
  name: HTMLSpanElement
  altitude: HTMLSpanElement
}

/** What a wide line looks like. */
interface LineStyle {
  colour: number
  opacity: number
  widthPx: number
  /** Dash and gap lengths in scene units, or null for a solid line. */
  dash: { size: number; gap: number } | null
  /** A per-point opacity multiplier (one per point, 0-1), for a line that fades along its length. */
  fade?: readonly number[]
}

function buildMarker(): Pick<DrawnSatellite, 'marker' | 'name' | 'altitude'> {
  const marker = document.createElement('div')
  marker.className = 'globe-sat globe-overlay--hidden'
  const bracket = document.createElement('span')
  bracket.className = 'globe-sat-bracket'
  bracket.innerHTML = BRACKET_SVG
  const glyph = document.createElement('span')
  glyph.className = 'globe-sat-glyph'
  glyph.innerHTML = SATELLITE_GLYPH_SVG
  // The flat map's label (SatelliteLabel): `.iss-label` with the name, then a
  // badge in the TRACKING badge's style, here giving the altitude.
  const label = document.createElement('span')
  label.className = 'iss-label globe-sat-label'
  const name = document.createElement('span')
  const altitude = document.createElement('span')
  altitude.className = 'iss-tracking-badge'
  label.append(name, altitude)
  marker.append(bracket, glyph, label)
  return { marker, name, altitude }
}

/**
 * A filled disc on the globe: a fan from the point beneath the satellite to
 * the first circle, then a strip between each pair of circles out to the edge.
 * Every circle has the same number of points, so point `step` of one circle
 * pairs with point `step` of the next.
 */
function footprintFill(centre: Vector3, rings: Vector3[][], stencilRef: number): Mesh {
  const pointsPerRing = FOOTPRINT_SEGMENTS + 1
  const positions = new Float32Array((1 + rings.length * pointsPerRing) * 3)
  centre.toArray(positions, 0)
  rings.forEach((ring, ringIndex) =>
    ring.forEach((point, step) =>
      point.toArray(positions, (1 + ringIndex * pointsPerRing + step) * 3),
    ),
  )
  const vertexIndex = (ringIndex: number, step: number): number =>
    1 + ringIndex * pointsPerRing + step
  const indices: number[] = []
  for (let step = 0; step < FOOTPRINT_SEGMENTS; step++) {
    indices.push(0, vertexIndex(0, step), vertexIndex(0, step + 1))
  }
  for (let ringIndex = 0; ringIndex < rings.length - 1; ringIndex++) {
    for (let step = 0; step < FOOTPRINT_SEGMENTS; step++) {
      const inner = vertexIndex(ringIndex, step)
      const innerNext = vertexIndex(ringIndex, step + 1)
      const outer = vertexIndex(ringIndex + 1, step)
      const outerNext = vertexIndex(ringIndex + 1, step + 1)
      indices.push(inner, outer, outerNext, inner, outerNext, innerNext)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  const material = new MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: FOOTPRINT_FILL_OPACITY,
    depthWrite: false,
    side: DoubleSide,
  })
  material.userData.baseOpacity = FOOTPRINT_FILL_OPACITY
  // The fill draws as before but marks its pixels with the cone's stencil
  // value, so the cone (drawn after it) leaves the footprint untouched.
  material.stencilWrite = true
  material.stencilRef = stencilRef
  material.stencilFunc = AlwaysStencilFunc
  material.stencilZPass = ReplaceStencilOp
  material.stencilFail = KeepStencilOp
  material.stencilZFail = KeepStencilOp
  const fill = new Mesh(geometry, material)
  // Drawn before every other see-through object, so its stencil marks are in
  // place when the cone draws (it sits on the surface, behind them all).
  fill.renderOrder = -1
  return fill
}

/**
 * The cone of sight: a fan of triangles from the satellite (`apex`) to each
 * point round the footprint's edge. Each edge line is tangent to the Earth,
 * so the cone just grazes the surface at the rim.
 *
 * Each corner carries its own alpha (1 at the satellite, 0 round the edge),
 * so the GPU blends a gradient down the cone: darkest at the satellite,
 * fading away towards the footprint.
 *
 * The cone has a near side and a far side, so most pixels sit behind two of
 * its faces; a stencil value of its own makes each pixel darken once, so the
 * cone's tint is even rather than doubled in the middle. It shares that value
 * with the footprint fill, so it never darkens the footprint itself: seen
 * from above, the footprint keeps the fill's own transparency.
 */
function footprintCone(apex: Vector3, edge: readonly Vector3[], stencilRef: number): Mesh {
  const positions = new Float32Array((1 + edge.length) * 3)
  apex.toArray(positions, 0)
  edge.forEach((point, step) => point.toArray(positions, (1 + step) * 3))
  const indices: number[] = []
  for (let step = 0; step < edge.length - 1; step++) indices.push(0, step + 1, step + 2)
  // RGBA per corner: black throughout; alpha 1 at the apex, 0 on the edge
  // (a zero-filled array already holds the edge's values).
  const colours = new Float32Array((1 + edge.length) * 4)
  colours[3] = 1
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('color', new BufferAttribute(colours, 4))
  geometry.setIndex(indices)
  const material = new MeshBasicMaterial({
    // White, so the per-corner colour (black) is what shows.
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: FOOTPRINT_CONE_OPACITY,
    depthWrite: false,
    side: DoubleSide,
  })
  material.userData.baseOpacity = FOOTPRINT_CONE_OPACITY
  material.stencilWrite = true
  material.stencilRef = stencilRef
  material.stencilFunc = NotEqualStencilFunc
  material.stencilZPass = ReplaceStencilOp
  material.stencilFail = KeepStencilOp
  material.stencilZFail = KeepStencilOp
  return new Mesh(geometry, material)
}

/** Draws a satellite at `strength` (0 = gone, 1 = fully shown): its lines, footprint and marker. */
function applyFade(drawn: DrawnSatellite, strength: number): void {
  drawn.group.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const material = object.material as MeshBasicMaterial | LineMaterial
    material.opacity = baseOpacity(material) * strength
  })
  drawn.marker.style.opacity = strength >= 1 ? '' : String(strength)
}

/** The satellites on one globe. */
export class SatelliteLayer {
  private readonly root = new Group()
  private readonly drawn = new Map<string, DrawnSatellite>()
  /** The canvas size in CSS pixels: wide lines need it to size themselves. */
  private readonly resolution = new Vector2(1, 1)
  private readonly lineMaterials = new Set<LineMaterial>()
  private trackVisible = true
  /** The one satellite whose orbits show (hovered, else selected), or null. */
  private trackOwnerNoradId: string | null = null
  private footprintVisible = true
  /**
   * Satellites fading out: when the fade started (performance.now ms), or null
   * while it waits for the globe to start turning to a new pick (`heldAtMs`
   * caps the wait).
   */
  private readonly leaving = new Map<DrawnSatellite, { startMs: number | null; heldAtMs: number }>()
  /** Satellites fading in, by NORAD id, with when they arrived. */
  private readonly arriving = new Map<string, number>()
  /** Reused vectors for the per-frame turn (no garbage every frame). */
  private readonly scratchFrom = new Vector3()
  private readonly scratchTo = new Vector3()

  constructor(
    scene: Scene,
    private readonly overlay: HTMLElement,
  ) {
    scene.add(this.root)
  }

  /** Keeps the wide lines' pixel widths right as the canvas resizes. */
  setResolution(width: number, height: number): void {
    this.resolution.set(width, height)
    for (const material of this.lineMaterials) material.resolution.copy(this.resolution)
  }

  /**
   * Replaces the satellites drawn (the selected one and any added to the globe).
   *
   * @param holdDepartures true while the globe is about to turn to a new pick:
   *   satellites leaving stay fully shown until {@link releaseDepartures}, so
   *   the old one fades as the turn begins, not before.
   */
  setSatellites(satellites: readonly GlobeSatellite[], holdDepartures = false): void {
    const keep = new Set(satellites.map((satellite) => satellite.noradId))
    const now = performance.now()
    for (const [noradId, drawn] of this.drawn) {
      if (keep.has(noradId)) continue
      // Fade out rather than vanish; it can no longer be picked or flown to.
      this.drawn.delete(noradId)
      this.arriving.delete(noradId)
      this.leaving.set(drawn, { startMs: holdDepartures ? null : now, heldAtMs: now })
    }
    for (const satellite of satellites) this.draw(satellite)
  }

  /** Shows or hides the orbits (the Space rail's GROUND TRACK switch). */
  setTrackVisible(visible: boolean): void {
    this.trackVisible = visible
    this.applyTrackVisibility()
  }

  /**
   * Picks the one satellite whose orbits show: the one the pointer is over,
   * otherwise the selected one, or null for none. Every other satellite shows
   * just its marker and footprint.
   */
  setTrackOwner(noradId: string | null): void {
    this.trackOwnerNoradId = noradId
    this.applyTrackVisibility()
    for (const drawn of this.drawn.values()) this.applyHovered(drawn.marker, drawn.satellite)
  }

  /**
   * Marks the track owner's marker as hovered, which turns its bracket white.
   * The owner is the satellite under the pointer unless it is the selected
   * one, whose bracket stays lime.
   */
  private applyHovered(marker: HTMLDivElement, satellite: GlobeSatellite): void {
    marker.classList.toggle(
      'globe-sat--hovered',
      !satellite.active && satellite.noradId === this.trackOwnerNoradId,
    )
  }

  private isTrackShown(noradId: string): boolean {
    return this.trackVisible && noradId === this.trackOwnerNoradId
  }

  private applyTrackVisibility(): void {
    for (const drawn of this.drawn.values()) {
      const shown = this.isTrackShown(drawn.satellite.noradId)
      for (const line of drawn.orbitLines) line.visible = shown
    }
  }

  /** Shows or hides every footprint and its cone (the Space rail's FOOTPRINT switch). */
  setFootprintVisible(visible: boolean): void {
    this.footprintVisible = visible
    for (const drawn of this.drawn.values()) drawn.footprint.visible = visible
  }

  /** The turn to a new pick has begun: held satellites start fading out. */
  releaseDepartures(): void {
    const now = performance.now()
    for (const fade of this.leaving.values()) fade.startMs ??= now
  }

  /** True while a satellite is fading in or out: the scene keeps drawing until it's done. */
  isAnimating(): boolean {
    return this.leaving.size > 0 || this.arriving.size > 0
  }

  /**
   * Steps the fades to now. Call before each render, so the frame shows the
   * new opacities (never a frame of a just-drawn satellite at full strength).
   */
  advanceFades(): void {
    const now = performance.now()
    for (const [drawn, fade] of this.leaving) {
      if (fade.startMs === null) {
        if (now - fade.heldAtMs < MAX_FADE_HOLD_MS) continue
        fade.startMs = now
      }
      const progress = (now - fade.startMs) / FADE_MS
      if (progress >= 1) {
        this.disposeGeometry(drawn)
        drawn.marker.remove()
        this.leaving.delete(drawn)
      } else {
        applyFade(drawn, 1 - progress)
      }
    }
    for (const [noradId, startedMs] of this.arriving) {
      // Removing a satellite also drops it from `arriving`, so it is still drawn.
      const drawn = this.drawn.get(noradId)!
      const progress = (now - startedMs) / FADE_MS
      applyFade(drawn, Math.min(1, progress))
      if (progress >= 1) this.arriving.delete(noradId)
    }
  }

  /** The satellite with this NORAD id, if it is drawn. */
  find(noradId: string): GlobeSatellite | null {
    const drawn = this.drawn.get(noradId)
    return drawn ? { ...drawn.satellite, ...drawn.place } : null
  }

  /**
   * Moves every satellite to where its path puts it at `nowMs`, turning its
   * drop line and footprint with it (the orbit itself doesn't move).
   *
   * @returns true when a marker has moved far enough on screen since the last
   *   render to be worth drawing.
   */
  advanceMotion(projector: GlobeProjector, nowMs: number): boolean {
    let moved = false
    for (const drawn of this.drawn.values()) {
      drawn.place = placeAt(drawn.satellite, nowMs)
      latLonToVector(
        drawn.place.lat,
        drawn.place.lon,
        altitudeToHeight(drawn.place.altKm, GLOBE_RADIUS),
        drawn.position,
      )
      drawn.follower.quaternion.setFromUnitVectors(
        this.scratchFrom.copy(drawn.drawnPosition).normalize(),
        this.scratchTo.copy(drawn.position).normalize(),
      )
      if (moved) continue
      const point = projector.toScreen(drawn.position)
      const visible = point.depth <= 1 && projector.isFacing(drawn.position)
      const last = drawn.lastScreen
      moved =
        visible !== (last !== null) ||
        (last !== null && Math.hypot(point.x - last.x, point.y - last.y) >= MOTION_REDRAW_PX)
    }
    return moved
  }

  /** The nearest visible marker's NORAD id within the pick radius of canvas point (x, y), or null. */
  pick(
    projector: GlobeProjector,
    x: number,
    y: number,
    radiusPx = SATELLITE_PICK_RADIUS_PX,
  ): string | null {
    let best: string | null = null
    let bestDistanceSq = radiusPx * radiusPx
    for (const [noradId, drawn] of this.drawn) {
      if (!projector.isFacing(drawn.position)) continue
      const point = projector.toScreen(drawn.position)
      if (point.depth > 1) continue
      const distanceSq = (point.x - x) ** 2 + (point.y - y) ** 2
      if (distanceSq >= bestDistanceSq) continue
      bestDistanceSq = distanceSq
      best = noradId
    }
    return best
  }

  /**
   * Places the markers for this frame.
   *
   * @param reserved boxes country names must avoid; each shown marker is added.
   */
  update(projector: GlobeProjector, reserved: ScreenBox[]): void {
    // Fading-out markers still move with the globe, but reserve no space.
    for (const drawn of this.leaving.keys()) this.placeMarker(projector, drawn)
    for (const drawn of this.drawn.values()) {
      const point = this.placeMarker(projector, drawn)
      drawn.lastScreen = point ? { x: point.x, y: point.y } : null
      if (!point) continue
      reserved.push([
        point.x - MARKER_CLEARANCE,
        point.y - MARKER_CLEARANCE,
        point.x + MARKER_CLEARANCE,
        point.y + MARKER_CLEARANCE,
      ])
    }
  }

  /** Moves a marker to its satellite's screen point; null (and hidden) when out of sight. */
  private placeMarker(
    projector: GlobeProjector,
    drawn: DrawnSatellite,
  ): { x: number; y: number } | null {
    const point = projector.toScreen(drawn.position)
    const visible = point.depth <= 1 && projector.isFacing(drawn.position)
    drawn.marker.classList.toggle('globe-overlay--hidden', !visible)
    if (!visible) return null
    drawn.marker.style.transform = `translate(${point.x}px, ${point.y}px)`
    return point
  }

  /** A wide line through `points` in `style`. */
  private wideLine(points: readonly Vector3[], style: LineStyle): Line2 {
    const geometry = new LineGeometry()
    geometry.setPositions(points.flatMap((point) => [point.x, point.y, point.z]))
    const material = new LineMaterial({
      color: style.colour,
      linewidth: style.widthPx,
      transparent: true,
      opacity: style.opacity,
      dashed: style.dash !== null,
      dashSize: style.dash?.size ?? 1,
      gapSize: style.dash?.gap ?? 1,
    })
    material.userData.baseOpacity = style.opacity
    material.stencilWrite = true
    material.stencilRef = claimStencilRef()
    material.stencilFunc = NotEqualStencilFunc
    material.stencilZPass = ReplaceStencilOp
    material.stencilFail = KeepStencilOp
    material.stencilZFail = KeepStencilOp
    if (style.fade) {
      addFadeAttributes(geometry, style.fade)
      enablePointFade(material)
    }
    material.resolution.copy(this.resolution)
    this.lineMaterials.add(material)
    const line = new Line2(geometry, material)
    // Dashes need each vertex's distance along the line.
    if (style.dash) line.computeLineDistances()
    return line
  }

  private draw(satellite: GlobeSatellite): void {
    const previous = this.drawn.get(satellite.noradId)
    if (previous) this.disposeGeometry(previous)
    if (!previous) {
      // Picked again while still fading out: drop the old copy, fade in afresh.
      for (const old of this.leaving.keys()) {
        if (old.satellite.noradId !== satellite.noradId) continue
        this.disposeGeometry(old)
        old.marker.remove()
        this.leaving.delete(old)
      }
      this.arriving.set(satellite.noradId, performance.now())
    }
    // Keep the marker element across redraws (only its text changes); the
    // lines are rebuilt from the new positions.
    const markerParts = previous
      ? { marker: previous.marker, name: previous.name, altitude: previous.altitude }
      : buildMarker()
    if (!previous) this.overlay.appendChild(markerParts.marker)

    const colour = satellite.active ? activeColour() : OTHER_COLOUR
    // Where its path puts it now (a re-read reply can be a few seconds old).
    const place = placeAt(satellite, performance.now())
    const height = altitudeToHeight(place.altKm, GLOBE_RADIUS)
    const position = latLonToVector(place.lat, place.lon, height)
    const group = new Group()

    const toPoints = (orbit: GlobeOrbit): Vector3[] =>
      orbit.points.map(([lon, lat, altKm]) =>
        latLonToVector(lat, lon, altitudeToHeight(altKm, GLOBE_RADIUS)),
      )
    const shown = satellite.orbits
      .filter((orbit) => SHOWN_ORBITS.has(orbit.index) && orbit.points.length >= 2)
      .sort((first, second) => first.index - second.index)
    const flown = shown.find((orbit) => orbit.index === 0)
    const ahead = joinOrbits(shown.filter((orbit) => orbit.index > 0).map(toPoints))
    const orbitLines: Line2[] = []
    if (flown) {
      // The orbit already flown is dotted, as on the flat map, but kept
      // quieter on the globe: short dots, wide gaps (a scene unit is about
      // two pixels at the start view).
      orbitLines.push(
        this.wideLine(toPoints(flown), {
          colour,
          opacity: FLOWN_ORBIT_OPACITY,
          widthPx: TRACK_WIDTH_PX,
          dash: { size: 0.4, gap: 1.8 },
        }),
      )
    }
    if (ahead.length >= 2) {
      // The orbits ahead as one line, fading smoothly to nothing at its end.
      orbitLines.push(
        this.wideLine(ahead, {
          colour,
          opacity: FORWARD_TRACK_OPACITY,
          widthPx: TRACK_WIDTH_PX,
          dash: null,
          fade: forwardTrackFade(ahead.length),
        }),
      )
    }
    for (const line of orbitLines) line.visible = this.isTrackShown(satellite.noradId)

    const dropLine = this.wideLine([latLonToVector(place.lat, place.lon, 0), position], {
      colour,
      opacity: 0.55,
      widthPx: TRACK_WIDTH_PX,
      dash: { size: 0.6, gap: 0.6 },
    })

    const footprint = new Group()
    const rings = footprintRings(place, place.altKm).map((ring) =>
      ring.map((point) => latLonToVector(point.lat, point.lon, FOOTPRINT_HEIGHT)),
    )
    const edge = rings[rings.length - 1]!
    const footprintStencilRef = claimStencilRef()
    footprint.add(
      footprintFill(
        latLonToVector(place.lat, place.lon, FOOTPRINT_HEIGHT),
        rings,
        footprintStencilRef,
      ),
      footprintCone(position, edge, footprintStencilRef),
      this.wideLine(edge, {
        colour: 0x000000,
        opacity: 1,
        widthPx: FOOTPRINT_OUTLINE_WIDTH_PX,
        dash: null,
      }),
    )
    footprint.visible = this.footprintVisible

    const follower = new Group()
    follower.add(dropLine, footprint)
    group.add(...orbitLines, follower)
    this.root.add(group)

    markerParts.name.textContent = satellite.name
    markerParts.altitude.textContent = formatAltitude(satellite.altKm)
    markerParts.marker.classList.toggle('globe-sat--active', satellite.active)
    this.applyHovered(markerParts.marker, satellite)
    markerParts.marker.dataset.noradId = satellite.noradId

    this.drawn.set(satellite.noradId, {
      satellite,
      place,
      position,
      drawnPosition: position.clone(),
      group,
      orbitLines,
      follower,
      footprint,
      lastScreen: previous?.lastScreen ?? null,
      ...markerParts,
    })
  }

  private disposeGeometry(drawn: DrawnSatellite): void {
    drawn.group.removeFromParent()
    drawn.group.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.geometry.dispose()
      const material = object.material as MeshBasicMaterial | LineMaterial
      if (material instanceof LineMaterial) this.lineMaterials.delete(material)
      material.dispose()
    })
  }

  /** Frees every line and removes every marker. */
  dispose(): void {
    for (const drawn of [...this.drawn.values(), ...this.leaving.keys()]) {
      this.disposeGeometry(drawn)
      drawn.marker.remove()
    }
    this.drawn.clear()
    this.leaving.clear()
    this.arriving.clear()
    this.root.removeFromParent()
  }
}
