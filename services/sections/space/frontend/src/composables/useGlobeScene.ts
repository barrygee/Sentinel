import { onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import type { LatLon } from '../globe/geo'
import type { GlobeSatellite } from '../globe/globeSatellite'
import { GlobeScene, type GlobeViewInsets } from '../globe/globeScene'

/** Where the globe is in its start-up: drawing its map, showing, or impossible here (no WebGL). */
export type GlobeStatus = 'loading' | 'ready' | 'unavailable'

/** What a component gets back from {@link useGlobeScene}. */
export interface GlobeSceneHandle {
  status: Ref<GlobeStatus>
  zoomIn: () => void
  zoomOut: () => void
  /** Back to the start view over the operator's location. */
  goHome: () => void
  /** Keyboard control; returns true when the key was used (prevent its default). */
  handleKey: (key: string) => boolean
  /** Glides the camera over a satellite, now or once it is drawn (false = once drawn). */
  flyToSatellite: (noradId: string) => boolean
}

/** The satellites to draw and the switches that shape them, kept in step with the globe. */
export interface GlobeSceneContent {
  satellites: Ref<GlobeSatellite[]>
  trackVisible: Ref<boolean>
  /** The one satellite whose orbits show (hovered, else selected), or null. */
  trackOwnerNoradId: Ref<string | null>
  footprintVisible: Ref<boolean>
  /** Whether the globe turns slowly on its own. */
  autoRotate: Ref<boolean>
  /** The satellite the camera keeps over, or null. */
  followedNoradId: Ref<string | null>
  /** What the side panel and rails cover of the canvas: the globe centres in the rest. */
  viewInsets: Ref<GlobeViewInsets>
  /** The viewer clicked a satellite (its NORAD id) or empty space (null). */
  onSelect: (noradId: string | null) => void
  /** The pointer moved onto a satellite (its NORAD id) or off every one (null). */
  onHover: (noradId: string | null) => void
}

/**
 * Runs the 3D globe on a canvas for the lifetime of the calling component:
 * builds it on mount, sizes it with its element, pauses it while the tab is
 * hidden, moves the home view with `home`, and frees everything (WebGL context
 * included) on unmount.
 *
 * @param canvas the canvas to draw on.
 * @param overlay an element laid over the canvas, for the HTML markers and names.
 * @param home the operator's location (null while unknown).
 * @param content the satellites and switches, kept in step with the globe.
 */
export function useGlobeScene(
  canvas: Ref<HTMLCanvasElement | null>,
  overlay: Ref<HTMLElement | null>,
  home: Ref<LatLon | null>,
  content: GlobeSceneContent,
): GlobeSceneHandle {
  const status = ref<GlobeStatus>('loading')
  const scene = shallowRef<GlobeScene | null>(null)
  let resizeObserver: ResizeObserver | null = null

  const onVisibilityChange = (): void => {
    if (document.hidden) scene.value?.pause()
    else scene.value?.start()
  }

  onMounted(() => {
    if (!canvas.value || !overlay.value) return
    const created = GlobeScene.create({
      canvas: canvas.value,
      overlay: overlay.value,
      home: home.value,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      onSelect: content.onSelect,
      onHover: content.onHover,
    })
    if (!created) {
      status.value = 'unavailable'
      return
    }
    scene.value = created
    created.setTrackVisible(content.trackVisible.value)
    created.setTrackOwner(content.trackOwnerNoradId.value)
    created.setFootprintVisible(content.footprintVisible.value)
    created.setAutoRotate(content.autoRotate.value)
    created.setSatellites(content.satellites.value)
    created.follow(content.followedNoradId.value)
    created.setViewInsets(content.viewInsets.value)
    const element = canvas.value
    created.resize(element.clientWidth, element.clientHeight)
    resizeObserver = new ResizeObserver(() =>
      created.resize(element.clientWidth, element.clientHeight),
    )
    resizeObserver.observe(element)
    document.addEventListener('visibilitychange', onVisibilityChange)
    if (!document.hidden) created.start()
    created.ready.then(
      () => {
        if (scene.value === created) status.value = 'ready'
      },
      () => {
        // The map data failed to load: show the globe anyway (stars, atmosphere,
        // satellites) rather than an endless loading state.
        if (scene.value === created) status.value = 'ready'
      },
    )
  })

  watch(home, (location) => scene.value?.setHome(location))
  watch(content.satellites, (satellites) => scene.value?.setSatellites(satellites))
  watch(content.trackVisible, (visible) => scene.value?.setTrackVisible(visible))
  watch(content.trackOwnerNoradId, (noradId) => scene.value?.setTrackOwner(noradId))
  watch(content.footprintVisible, (visible) => scene.value?.setFootprintVisible(visible))
  watch(content.autoRotate, (enabled) => scene.value?.setAutoRotate(enabled))
  watch(content.followedNoradId, (noradId) => scene.value?.follow(noradId))
  watch(content.viewInsets, (insets) => scene.value?.setViewInsets(insets))

  onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)
    scene.value?.dispose()
    scene.value = null
  })

  return {
    status,
    zoomIn: () => scene.value?.zoomIn(),
    zoomOut: () => scene.value?.zoomOut(),
    goHome: () => scene.value?.goHome(),
    handleKey: (key) => scene.value?.handleKey(key) ?? false,
    flyToSatellite: (noradId) => scene.value?.flyToSatellite(noradId) ?? false,
  }
}
