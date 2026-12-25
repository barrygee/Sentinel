import type { LayerSpecification } from 'maplibre-gl'
import type { MeshPacket, MeshPacketDetail } from '../api/meshTypes'
import type { MeshPalette } from './meshPalette'
import { MESH_LAYER } from './meshLayerIds'
import { MeshMapLayer } from './meshMapLayer'
import { meshPacketKind } from './meshSymbols'
import { packetImageId } from './meshSymbolImages'
import type { MeshPosition } from './meshPositions'
import {
  frameOf,
  lastKnownPlace,
  LEG_DURATION_MS,
  routeLegs,
  type PacketAnimation,
  type RouteLeg,
} from './packetAnimation'

/** Packets drawn at once; on a busier mesh the oldest makes way. */
const MAX_ANIMATIONS = 60
/** Packets whose drawn hops are remembered, for the later observers of the same packet. */
const MAX_REMEMBERED_PACKETS = 300
/** Each frame redraws the sources, and thirty a second looks smooth. */
const FRAME_INTERVAL_MS = 1_000 / 30
const MARK_RADIUS_PX = 18

function legKey({ from, to }: RouteLeg): string {
  return `${from.join()}>${to.join()}`
}

/** Packets moving along their routes as they are heard, each leaving a fading trail. */
export class MeshLivePacketsLayer extends MeshMapLayer {
  protected readonly sourceIds = [MESH_LAYER.trails, MESH_LAYER.marks, MESH_LAYER.packets]

  private animations: PacketAnimation[] = []
  /** The hops already drawn for each recent packet, by hash, with its mark if it had one. */
  private readonly drawnByHash = new Map<string, Set<string>>()
  private palette: MeshPalette | null = null
  private frameRequest: number | null = null
  private lastFrameAt = 0
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  /**
   * Draw one hearing of a packet. Observers of a flooded packet share the start
   * of its route, so only the hops not drawn for it yet are drawn.
   */
  play(packet: MeshPacket, uncertainHopsShown: boolean): void {
    // A hidden page draws no frames, so its packets would all set off together on return.
    if (!this.isShown || document.hidden) return
    const { route } = packet.hearing
    const place = lastKnownPlace(route)
    if (!place) return
    const allLegs = routeLegs(route)
    const drawn = this.hopsDrawnFor(packet.hash)
    const legs = allLegs.filter(
      (leg) => (leg.certain || uncertainHopsShown) && !drawn.has(legKey(leg)),
    )
    if (legs.length === 0) {
      // Nothing moves: mark the one known place, once, unless its hops were drawn or hidden.
      if (allLegs.length > 0 || drawn.has(place.join())) return
      drawn.add(place.join())
    }
    for (const leg of legs) drawn.add(legKey(leg))
    this.animate({ kind: meshPacketKind(packet.type), legs, place, startedAt: performance.now() })
  }

  /**
   * Draw a packet again, along every route it was heard on at once. Uncertain
   * hops are always drawn: the operator asked for this packet's whole way.
   */
  replay({ type, hearings }: MeshPacketDetail): void {
    if (!this.isShown) return
    const kind = meshPacketKind(type)
    const startedAt = performance.now()
    const drawn = new Set<string>()
    let hasMoved = false
    let markedPlace: MeshPosition | null = null
    for (const { route } of hearings) {
      const place = lastKnownPlace(route)
      if (!place) continue
      markedPlace ??= place
      const allLegs = routeLegs(route)
      // Observers share the start of a flooded packet's route: draw it once, and
      // set off along the rest when the packet gets there.
      const firstNew = allLegs.findIndex((leg) => !drawn.has(legKey(leg)))
      if (firstNew === -1) continue
      const legs = allLegs.slice(firstNew)
      for (const leg of legs) drawn.add(legKey(leg))
      hasMoved = true
      this.animate({
        kind,
        legs,
        place,
        startedAt,
        delayMs: this.reducedMotion.matches ? 0 : firstNew * LEG_DURATION_MS,
      })
    }
    if (!hasMoved && markedPlace) this.animate({ kind, legs: [], place: markedPlace, startedAt })
  }

  override draw(palette: MeshPalette): void {
    this.palette = palette
    super.draw(palette)
  }

  override setVisible(visible: boolean): void {
    super.setVisible(visible)
    if (!visible) this.stop()
  }

  /** Drop every packet being drawn. */
  stop(): void {
    if (this.frameRequest !== null) cancelAnimationFrame(this.frameRequest)
    this.frameRequest = null
    this.animations = []
  }

  protected buildLayers(): LayerSpecification[] {
    const trailPaint = {
      'line-color': ['get', 'colour'],
      'line-opacity': ['get', 'opacity'],
    }
    return [
      {
        id: MESH_LAYER.trails,
        type: 'line',
        source: MESH_LAYER.trails,
        filter: ['get', 'certain'],
        layout: { 'line-cap': 'round' },
        paint: { ...trailPaint, 'line-width': 3 },
      },
      {
        id: MESH_LAYER.uncertainTrails,
        type: 'line',
        source: MESH_LAYER.trails,
        filter: ['!', ['get', 'certain']],
        paint: { ...trailPaint, 'line-width': 2, 'line-dasharray': [2, 2] },
      },
      {
        id: MESH_LAYER.marks,
        type: 'circle',
        source: MESH_LAYER.marks,
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-opacity': 0,
          'circle-stroke-width': 2,
          'circle-stroke-color': ['get', 'colour'],
          'circle-stroke-opacity': ['get', 'opacity'],
        },
      },
      {
        id: MESH_LAYER.packets,
        type: 'symbol',
        source: MESH_LAYER.packets,
        layout: {
          'icon-image': ['get', 'image'],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      },
    ] as LayerSpecification[]
  }

  private animate(animation: PacketAnimation): void {
    this.animations.push(animation)
    if (this.animations.length > MAX_ANIMATIONS) this.animations.shift()
    this.requestFrame()
  }

  private hopsDrawnFor(hash: string): Set<string> {
    const known = this.drawnByHash.get(hash)
    if (known) return known
    const drawn = new Set<string>()
    this.drawnByHash.set(hash, drawn)
    if (this.drawnByHash.size > MAX_REMEMBERED_PACKETS) {
      const [oldestHash] = this.drawnByHash.keys()
      this.drawnByHash.delete(oldestHash!)
    }
    return drawn
  }

  private requestFrame(): void {
    this.frameRequest ??= requestAnimationFrame(this.onFrame)
  }

  private readonly onFrame = (now: number): void => {
    this.frameRequest = null
    if (now - this.lastFrameAt >= FRAME_INTERVAL_MS) {
      this.lastFrameAt = now
      this.drawFrame(now)
    }
    // The frame that finds the last packet finished has also cleared it from the map.
    if (this.animations.length > 0) this.requestFrame()
  }

  private drawFrame(now: number): void {
    if (!this.palette) return
    const trails: GeoJSON.Feature[] = []
    const marks: GeoJSON.Feature[] = []
    const packets: GeoJSON.Feature[] = []
    this.animations = this.animations.filter((animation) => {
      const frame = frameOf(animation, now, this.reducedMotion.matches)
      if (!frame) return false
      const colour = this.palette!.packets[animation.kind]
      for (const { from, to, certain, opacity } of frame.trails) {
        trails.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [from, to] },
          properties: { colour, certain, opacity },
        })
      }
      if (frame.mark) {
        const { at, progress, opacity } = frame.mark
        marks.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: at },
          properties: { colour, opacity, radius: MARK_RADIUS_PX * progress },
        })
      }
      if (frame.packetAt) {
        packets.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: frame.packetAt },
          properties: { image: packetImageId(animation.kind) },
        })
      }
      return true
    })
    this.setFeatures(MESH_LAYER.trails, trails)
    this.setFeatures(MESH_LAYER.marks, marks)
    this.setFeatures(MESH_LAYER.packets, packets)
  }
}
