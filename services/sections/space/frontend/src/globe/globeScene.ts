/**
 * The Space section's 3D globe: renderer, scene, camera and frame loop,
 * composed from the layer modules beside it. A port of the sentinel-site
 * header globe, so the two look the same: the dark basemap from Natural Earth
 * vectors, the UK detail patch, polar caps, a sharp patch for the area in view,
 * day/night shading, atmosphere, stars, the Moon and country names, with the satellites
 * at their real altitude on top (`satelliteLayer.ts`).
 *
 * Framework-free: `useGlobeScene` owns its lifecycle from Vue.
 */
import {
  Material,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Texture,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { createAtmosphere } from './atmosphere'
import { CameraController, fitDistance, MAX_DISTANCE, ZOOM_STEP } from './cameraController'
import { CountryLabelLayer, type ScreenBox } from './countryLabels'
import { createDayNightMaterial, createSunDirectionUniform } from './dayNightMaterial'
import {
  baseMapWidth,
  createLayerTexture,
  paintWorldCanvas,
  spaceColour,
  usesDarkMapColours,
} from './earthTexture'
import { GLOBE_RADIUS, latLonToVector, subsolarPoint, type LatLon } from './geo'
import { altitudeToHeight, type GlobeSatellite } from './globeSatellite'
import { GlobeProjector } from './globeProjector'
import { HomeMarker } from './homeMarker'
import { handleGlobeKey } from './keyboardControls'
import { createMoon, placeMoon } from './moon'
import { loadGlobalSet } from './naturalEarth'
import { attachPointerControls } from './pointerControls'
import { createPolarCaps } from './polarCaps'
import { SATELLITE_PICK_RADIUS_PX, SatelliteLayer } from './satelliteLayer'
import { SharpDetailPatch, type ViewportSample } from './sharpDetailPatch'
import { createStarField, STAR_SHELL_RADIUS } from './starField'
import { createUkDetailPatch } from './ukDetailPatch'

/** Vertical field of view in degrees (the site globe's). */
const FIELD_OF_VIEW = 30
/** How long the globe takes to slide to a new centre: the side panel's own slide (MapSidebar). */
const VIEW_SHIFT_MS = 200
/** Below this width the camera eases faster and canvases stay small. */
const NARROW_WIDTH = 900
/** A frame never advances the camera by more than this (after a hidden tab, say). */
const MAX_FRAME_SECONDS = 1
/** A finger is less precise than a mouse: taps reach markers this far away. */
const TOUCH_PICK_RADIUS_PX = 24
/** The furthest the camera stays when flying to a satellite (it keeps any closer view). */
const SATELLITE_VIEW_DISTANCE = 300
/**
 * The camera's far plane: the whole star shell (which sits beyond the Moon's
 * orbit) stays in front of it even from the furthest camera position.
 */
const FAR_PLANE = STAR_SHELL_RADIUS + MAX_DISTANCE + 600
/**
 * How often a still globe draws anyway (ms): enough for the day/night line,
 * which moves a quarter of a degree a minute, and for textures that finish
 * painting in the background to appear.
 */
const IDLE_RENDER_INTERVAL_MS = 1000
/**
 * Highest device pixel ratio drawn at. A 2× screen at 1.5× looks the same for
 * a globe but draws 44% fewer pixels every frame.
 */
const MAX_PIXEL_RATIO = 1.5

/** What the globe needs from its host. */
/** Canvas CSS pixels covered at the left and right by chrome laid over the globe. */
export interface GlobeViewInsets {
  left: number
  right: number
}

export interface GlobeSceneOptions {
  canvas: HTMLCanvasElement
  /** An element laid exactly over the canvas, for the HTML labels. */
  overlay: HTMLElement
  /** The operator's location: the start view and the home marker (null = none known). */
  home: LatLon | null
  reducedMotion: boolean
  /** The viewer clicked or tapped a satellite (its NORAD id), or empty globe/space (null). */
  onSelect?: (noradId: string | null) => void
  /** The pointer moved onto a satellite (its NORAD id) or off every one (null). */
  onHover?: (noradId: string | null) => void
}

/** The start view when no location is known: the North Atlantic, Europe in sight. */
const FALLBACK_CENTRE: LatLon = { lat: 40, lon: -10 }

/** Tries WebGL with antialiasing, then without, then on the low-power GPU. */
function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer | null {
  const attempts: Array<ConstructorParameters<typeof WebGLRenderer>[0]> = [
    // A stencil buffer (off by default since three r163) lets each orbit
    // line draw every pixel once: see `claimStencilRef` in satelliteLayer.
    { canvas, antialias: true, stencil: true },
    { canvas, antialias: false, stencil: true },
    { canvas, antialias: false, stencil: true, powerPreference: 'low-power' },
  ]
  for (const attempt of attempts) {
    try {
      return new WebGLRenderer(attempt)
    } catch {
      // No context with these settings; try the next.
    }
  }
  return null
}

/** Frees every geometry, material and texture under `root`. */
function disposeObjectTree(root: Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Points)) return
    object.geometry.dispose()
    const materials: Material[] = Array.isArray(object.material)
      ? object.material
      : [object.material]
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof Texture) value.dispose()
      const uniforms = (material as Material & { uniforms?: Record<string, { value: unknown }> })
        .uniforms
      for (const uniform of Object.values(uniforms ?? {})) {
        if (uniform.value instanceof Texture) uniform.value.dispose()
      }
      material.dispose()
    }
  })
}

/** One running globe. Create it with {@link GlobeScene.create}. */
export class GlobeScene {
  readonly controller: CameraController
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, FAR_PLANE)
  private readonly projector: GlobeProjector
  private readonly sunDirection = createSunDirectionUniform()
  private readonly baseMesh: Mesh
  /** The Moon at its real place, size and phase. */
  private readonly moon: Mesh
  private readonly countryLabels: CountryLabelLayer
  private readonly homeMarker: HomeMarker
  private readonly satellites: SatelliteLayer
  private readonly detachPointer: () => void
  /** The satellite the camera keeps over (the Space section's follow), or null. */
  private followNoradId: string | null = null
  /** A satellite asked to be flown to before it was drawn: flown to once it is. */
  private pendingFlyNoradId: string | null = null
  private sharpPatch: SharpDetailPatch | null = null
  private home: LatLon | null
  private frameRequest = 0
  private lastFrameMs = 0
  /** Set when something drawn changed; the next frame draws even if the camera is still. */
  private needsRender = true
  private lastRenderMs = 0
  private running = false
  /** False until the first resize, which snaps the camera to the fitted start view. */
  private sized = false
  /** Canvas pixels covered at each side (the open side panel, the rails). */
  private viewInsets: GlobeViewInsets = { left: 0, right: 0 }
  /** How far right of the canvas centre the globe is drawn now, in CSS pixels. */
  private viewShift = 0
  /** The slide to a new centre under way: where it started, where it ends, when it began. */
  private viewShiftSlide: { from: number; to: number; startMs: number | null } | null = null
  private disposed = false
  /** Resolves once the base map has painted (the globe is worth showing). */
  readonly ready: Promise<void>

  /**
   * Builds the globe on `options.canvas`.
   *
   * @returns null when the browser can't give it a WebGL context.
   */
  static create(options: GlobeSceneOptions): GlobeScene | null {
    const renderer = createRenderer(options.canvas)
    return renderer ? new GlobeScene(renderer, options) : null
  }

  private constructor(
    private readonly renderer: WebGLRenderer,
    private readonly options: GlobeSceneOptions,
  ) {
    // Keep the context restorable after a GPU reset instead of losing the page's globe.
    options.canvas.addEventListener('webglcontextlost', this.onContextLost)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO))
    renderer.outputColorSpace = SRGBColorSpace
    renderer.setClearColor(spaceColour(), 1)

    this.home = options.home
    this.projector = new GlobeProjector(this.camera)
    const centre = options.home ?? FALLBACK_CENTRE
    this.controller = new CameraController(
      this.camera,
      { ...centre, distance: 225 },
      options.reducedMotion,
    )

    for (const stars of createStarField()) this.scene.add(stars)
    // Hidden until its texture is painted, so the first frames show space, not a black ball.
    this.baseMesh = new Mesh(
      new SphereGeometry(GLOBE_RADIUS, 192, 96),
      createDayNightMaterial(null, this.sunDirection),
    )
    this.baseMesh.visible = false
    this.scene.add(this.baseMesh)
    // NIGHT and GREEN CAMO leave out the two layers painted in the dark map's own colours:
    // the UK patch is a pre-rendered image of it (the sharp patch still draws
    // the area in view, in the theme's palette), and the blue glow at the limb
    // is the brightest thing on the globe.
    if (usesDarkMapColours()) {
      this.scene.add(createUkDetailPatch(renderer, this.sunDirection))
      this.scene.add(createAtmosphere())
    }
    this.moon = createMoon(this.sunDirection)
    placeMoon(this.moon, new Date())
    this.scene.add(this.moon)

    this.satellites = new SatelliteLayer(this.scene, options.overlay)
    this.detachPointer = attachPointerControls(options.canvas, this.controller, this.projector, {
      onTap: (x, y, isTouch) => {
        const noradId = this.satellites.pick(
          this.projector,
          x,
          y,
          isTouch ? TOUCH_PICK_RADIUS_PX : SATELLITE_PICK_RADIUS_PX,
        )
        options.onSelect?.(noradId)
      },
      onHover: (point) => {
        const noradId = point ? this.satellites.pick(this.projector, point.x, point.y) : null
        options.canvas.classList.toggle('globe-canvas--over-object', noradId !== null)
        options.onHover?.(noradId)
      },
    })

    this.homeMarker = new HomeMarker(options.overlay)
    this.homeMarker.setLocation(options.home)
    this.countryLabels = new CountryLabelLayer(options.overlay)
    void this.countryLabels.load()
    this.ready = this.paintMap()
  }

  /** Paints the base map, then the polar caps and the sharp patch, from the 50 m vectors. */
  private async paintMap(): Promise<void> {
    const set = await loadGlobalSet()
    if (this.disposed) return
    const canvas = paintWorldCanvas(set, baseMapWidth(this.renderer))
    if (canvas) {
      const material = this.baseMesh.material as ReturnType<typeof createDayNightMaterial>
      material.uniforms.map!.value = createLayerTexture(canvas, this.renderer)
      this.baseMesh.visible = true
      this.invalidate()
    }
    // The caps are a second big paint: give the browser a frame in between.
    await new Promise((resolve) => requestAnimationFrame(resolve))
    if (this.disposed) return
    for (const cap of createPolarCaps(set, this.renderer, this.sunDirection)) this.scene.add(cap)
    this.sharpPatch = new SharpDetailPatch(set, this.renderer, this.sunDirection, this.scene)
    this.invalidate()
  }

  /** Sizes the drawing buffer and camera to the canvas's CSS size. */
  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return
    this.renderer.setSize(width, height, false)
    this.projector.width = width
    this.projector.height = height
    this.satellites.setResolution(width, height)
    this.camera.aspect = width / height
    this.applyViewShift()
    this.applyHome(this.home)
    this.invalidate()
    if (!this.sized) {
      this.sized = true
      this.controller.jumpToGoal()
    }
  }

  /**
   * Centres the globe in the part of the canvas nothing covers: the side panel
   * and rails sit over the canvas, so the globe slides right by half of what
   * they cover (left minus right) instead of hiding behind them. The canvas
   * itself stays full size, so stars still fill the screen. Slides in step
   * with the panel, or jumps before the first draw or with reduced motion.
   */
  setViewInsets(insets: GlobeViewInsets): void {
    const left = Math.max(0, insets.left)
    const right = Math.max(0, insets.right)
    if (left === this.viewInsets.left && right === this.viewInsets.right) return
    this.viewInsets = { left, right }
    const target = (left - right) / 2
    if (!this.sized || this.options.reducedMotion) {
      this.viewShiftSlide = null
      this.viewShift = target
      this.applyViewShift()
    } else {
      this.viewShiftSlide = { from: this.viewShift, to: target, startMs: null }
    }
    this.applyHome(this.home)
    this.invalidate()
  }

  /** Points the camera's frustum so the globe's centre lands `viewShift` px right of the canvas centre. */
  private applyViewShift(): void {
    const { width, height } = this.projector
    if (this.viewShift === 0) this.camera.clearViewOffset()
    else this.camera.setViewOffset(width, height, -this.viewShift, 0, width, height)
    this.camera.updateProjectionMatrix()
  }

  /** Advances a slide to a new centre; true while one is under way. */
  private advanceViewShift(nowMs: number): boolean {
    const slide = this.viewShiftSlide
    if (!slide) return false
    slide.startMs ??= nowMs
    const progress = Math.min(1, (nowMs - slide.startMs) / VIEW_SHIFT_MS)
    // Ease in and out, like the panel's CSS `ease`.
    const eased = progress * progress * (3 - 2 * progress)
    this.viewShift = slide.from + (slide.to - slide.from) * eased
    this.applyViewShift()
    if (progress >= 1) this.viewShiftSlide = null
    return true
  }

  /** Moves the home view and marker (the start view follows until the viewer moves it). */
  setHome(home: LatLon | null): void {
    this.home = home
    this.homeMarker.setLocation(home)
    this.applyHome(home)
    this.invalidate()
  }

  private applyHome(home: LatLon | null): void {
    const centre = home ?? FALLBACK_CENTRE
    this.controller.setHome({
      ...centre,
      // Fit the globe to the width left uncovered, not the whole canvas.
      distance: fitDistance(
        Math.max(1, this.projector.width - this.viewInsets.left - this.viewInsets.right),
        this.projector.height,
        FIELD_OF_VIEW,
      ),
    })
  }

  /** Replaces the satellites drawn; a followed one keeps the camera over it. */
  setSatellites(satellites: readonly GlobeSatellite[]): void {
    // A pick is waiting to be flown to: the old satellite fades as the turn starts.
    this.satellites.setSatellites(satellites, this.pendingFlyNoradId !== null)
    this.invalidate()
    // A followed satellite is tracked every frame (see `frame`).
    if (this.pendingFlyNoradId) this.flyToSatellite(this.pendingFlyNoradId)
  }

  /** Turns the globe slowly on its own, or stops it (the rail's AUTO-ROTATE switch). */
  setAutoRotate(enabled: boolean): void {
    this.controller.autoRotate = enabled
    this.invalidate()
  }

  /** Shows or hides the orbits. */
  setTrackVisible(visible: boolean): void {
    this.satellites.setTrackVisible(visible)
    this.invalidate()
  }

  /** Shows only this satellite's orbits (hovered, else selected), or none for null. */
  setTrackOwner(noradId: string | null): void {
    this.satellites.setTrackOwner(noradId)
    this.invalidate()
  }

  /** Shows or hides the footprints. */
  setFootprintVisible(visible: boolean): void {
    this.satellites.setFootprintVisible(visible)
    this.invalidate()
  }

  /** Keeps the camera over a satellite as it moves (null = stop following). */
  follow(noradId: string | null): void {
    this.followNoradId = noradId
    if (noradId) this.flyToSatellite(noradId)
  }

  /**
   * Glides the camera over a satellite, far enough out to see it above the
   * surface. A satellite not drawn yet (just picked, its first position still
   * on the way) is flown to as soon as {@link setSatellites} draws it.
   *
   * @returns true when the camera set off now, false when it will once drawn.
   */
  flyToSatellite(noradId: string): boolean {
    const satellite = this.satellites.find(noradId)
    if (!satellite) {
      this.pendingFlyNoradId = noradId
      return false
    }
    this.pendingFlyNoradId = null
    this.satellites.releaseDepartures()
    // Higher satellites need the camera further out to stay in view.
    const clearance = GLOBE_RADIUS + altitudeToHeight(satellite.altKm, GLOBE_RADIUS)
    const distance = Math.max(
      Math.min(this.controller.goal.distance, SATELLITE_VIEW_DISTANCE),
      clearance * 1.6,
    )
    this.controller.flyTo(satellite, distance)
    return true
  }

  /** Back to the start view over the operator's location. */
  goHome(): void {
    this.followNoradId = null
    this.pendingFlyNoradId = null
    this.satellites.releaseDepartures()
    this.controller.goHome()
  }

  /** One zoom-button step in. */
  zoomIn(): void {
    this.controller.zoomBy(ZOOM_STEP)
  }

  /** One zoom-button step out. */
  zoomOut(): void {
    this.controller.zoomBy(1 / ZOOM_STEP)
  }

  /** Keyboard control; returns true when the key was used. */
  handleKey(key: string): boolean {
    return handleGlobeKey(key, this.controller)
  }

  /** Something drawn changed: the next frame draws even with the camera still. */
  private invalidate(): void {
    this.needsRender = true
  }

  /** Starts (or resumes) the frame loop. */
  start(): void {
    if (this.running || this.disposed) return
    this.running = true
    this.needsRender = true
    this.lastFrameMs = performance.now()
    this.frameRequest = requestAnimationFrame(this.frame)
  }

  /** Stops the frame loop (hidden tab); {@link start} resumes it. */
  pause(): void {
    this.running = false
    cancelAnimationFrame(this.frameRequest)
  }

  private readonly frame = (nowMs: number): void => {
    if (!this.running) return
    const deltaSeconds = Math.min(MAX_FRAME_SECONDS, Math.max(0, (nowMs - this.lastFrameMs) / 1000))
    this.lastFrameMs = nowMs
    if (this.followNoradId && !this.controller.dragging) {
      const followed = this.satellites.find(this.followNoradId)
      if (followed) this.controller.track(followed)
    }
    this.controller.update(deltaSeconds, this.projector.width < NARROW_WIDTH)

    const now = new Date()
    const sun = subsolarPoint(now)
    latLonToVector(sun.lat, sun.lon, 0, this.sunDirection.value).normalize()
    placeMoon(this.moon, now)
    this.sharpPatch?.update(
      {
        settled: this.controller.isSettled(),
        viewDistance: this.controller.view.distance,
        pixelsPerDegree: this.pixelsPerDegree(),
        sampleViewport: () => this.sampleViewport(),
      },
      nowMs,
    )
    // Draw only when something can have changed on screen: the camera is
    // moving, something drawn changed, or it's time for the idle refresh
    // (the day/night line creeps on, a detail texture finished painting).
    // A still globe drawn at full frame rate costs the whole page smoothness.
    const viewShifting = this.advanceViewShift(nowMs)
    const satellitesMoved = this.satellites.advanceMotion(this.projector, nowMs)
    const moving =
      viewShifting ||
      satellitesMoved ||
      this.controller.dragging ||
      this.controller.isMoving() ||
      this.satellites.isAnimating()
    if (!moving && !this.needsRender && nowMs - this.lastRenderMs < IDLE_RENDER_INTERVAL_MS) {
      this.frameRequest = requestAnimationFrame(this.frame)
      return
    }
    this.needsRender = false
    this.lastRenderMs = nowMs

    this.satellites.advanceFades()
    this.renderer.render(this.scene, this.camera)

    const reserved: ScreenBox[] = []
    const homeBox = this.homeMarker.update(this.projector)
    if (homeBox) reserved.push(homeBox)
    // Satellites before country names, so a name never covers a satellite.
    this.satellites.update(this.projector, reserved)
    this.countryLabels.update(this.projector, this.controller.view.distance, reserved)

    this.frameRequest = requestAnimationFrame(this.frame)
  }

  /** Screen pixels per degree of arc at the centre of the view. */
  private pixelsPerDegree(): number {
    const halfFovTangent = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180)
    const arcPerDegree = (GLOBE_RADIUS * Math.PI) / 180
    return (
      (arcPerDegree * this.projector.height) /
      (2 * halfFovTangent * (this.controller.view.distance - GLOBE_RADIUS))
    )
  }

  /** A 13 × 11 grid of viewport points that hit the globe, with how squarely each faces the camera. */
  private sampleViewport(): ViewportSample[] {
    const cameraDirection = this.camera.position.clone().normalize()
    const samples: ViewportSample[] = []
    for (let column = 0; column <= 12; column++) {
      for (let row = 0; row <= 10; row++) {
        const position = this.projector.latLonAt(
          (this.projector.width * column) / 12,
          (this.projector.height * row) / 10,
        )
        if (!position) continue
        const facing = latLonToVector(position.lat, position.lon).normalize().dot(cameraDirection)
        samples.push({ position, facing })
      }
    }
    return samples
  }

  private readonly onContextLost = (event: Event): void => {
    event.preventDefault()
  }

  /** Stops the loop and frees every GPU resource, the context and the overlays. */
  dispose(): void {
    this.disposed = true
    this.pause()
    this.options.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.detachPointer()
    this.satellites.dispose()
    this.sharpPatch?.dispose()
    disposeObjectTree(this.scene)
    this.countryLabels.dispose()
    this.homeMarker.dispose()
    this.renderer.dispose()
    // Browsers cap live WebGL contexts; release this one now rather than at GC.
    this.renderer.forceContextLoss()
  }
}
