import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AlwaysStencilFunc,
  DoubleSide,
  Group,
  BufferAttribute,
  BufferGeometry,
  Mesh,
  MeshBasicMaterial,
  NotEqualStencilFunc,
  PerspectiveCamera,
  ReplaceStencilOp,
  Scene,
  Vector3,
  type Object3D,
} from 'three'
import { Line2 } from 'three/examples/jsm/lines/Line2.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { ScreenBox } from './countryLabels'
import { GLOBE_RADIUS, latLonToVector } from './geo'
import { GlobeProjector } from './globeProjector'
import { EARTH_RADIUS_KM, altitudeToHeight, type GlobeSatellite } from './globeSatellite'
import {
  footprintRing,
  footprintRings,
  formatAltitude,
  forwardTrackFade,
  joinOrbits,
  SATELLITE_PICK_RADIUS_PX,
  SatelliteLayer,
} from './satelliteLayer'

let now = 0
let scene: Scene
let overlay: HTMLElement
let layer: SatelliteLayer

function projectorOver(lat = 0, lon = 0): GlobeProjector {
  const camera = new PerspectiveCamera(30, 1, 1, 9000)
  latLonToVector(lat, lon, 400, camera.position)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const projector = new GlobeProjector(camera)
  projector.width = 800
  projector.height = 800
  return projector
}

function satellite(overrides: Partial<GlobeSatellite> = {}): GlobeSatellite {
  return {
    noradId: '25544',
    name: 'ISS (ZARYA)',
    lat: 0,
    lon: 0,
    altKm: 420,
    velocityKms: 7.66,
    orbits: [0, 1, 2, 3].map((index) => ({
      index,
      points: [
        [index * 10, 0, 420],
        [index * 10 + 5, 5, 421],
      ] as const,
    })) as GlobeSatellite['orbits'],
    path: null,
    active: true,
    ...overrides,
  }
}

const marker = (noradId = '25544'): HTMLElement =>
  overlay.querySelector<HTMLElement>(`.globe-sat[data-norad-id="${noradId}"]`)!

/** Every wide line in the scene, with its material. */
function lines(): Array<{ line: Line2; material: LineMaterial }> {
  const found: Array<{ line: Line2; material: LineMaterial }> = []
  scene.traverse((object) => {
    if (object instanceof Line2) found.push({ line: object, material: object.material })
  })
  return found
}

/** The footprint fill meshes in the scene. */
function fills(): MeshBasicMaterial[] {
  const found: MeshBasicMaterial[] = []
  scene.traverse((object) => {
    if (object instanceof Mesh && object.material instanceof MeshBasicMaterial) {
      found.push(object.material)
    }
  })
  return found
}

/** The cone of sight meshes in the scene: the only meshes coloured per corner. */
function cones(): Array<Mesh<BufferGeometry, MeshBasicMaterial>> {
  const found: Array<Mesh<BufferGeometry, MeshBasicMaterial>> = []
  scene.traverse((object) => {
    if (
      object instanceof Mesh &&
      object.material instanceof MeshBasicMaterial &&
      object.material.vertexColors
    ) {
      found.push(object as Mesh<BufferGeometry, MeshBasicMaterial>)
    }
  })
  return found
}

/** The footprint fill meshes: plain-coloured, not the cone. */
function fillMeshes(): Mesh[] {
  const found: Mesh[] = []
  scene.traverse((object) => {
    if (
      object instanceof Mesh &&
      object.material instanceof MeshBasicMaterial &&
      !object.material.vertexColors
    ) {
      found.push(object)
    }
  })
  return found
}

/** Whether an object and every group above it is visible. */
function shownInScene(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (!node.visible) return false
  }
  return true
}

beforeEach(() => {
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  scene = new Scene()
  overlay = document.createElement('div')
  layer = new SatelliteLayer(scene, overlay)
})

afterEach(() => {
  layer.dispose()
})

describe('formatAltitude', () => {
  it('rounds to whole kilometres with thousands separators', () => {
    expect(formatAltitude(420.4)).toBe('420 KM')
    expect(formatAltitude(35786.2)).toBe('35,786 KM')
  })
})

describe('footprints', () => {
  it('rings the ground a satellite can see, closed, at the backend’s radius', () => {
    const ring = footprintRing({ lat: 0, lon: 0 }, 420)
    expect(ring).toHaveLength(181)
    expect(ring[0]!.lat).toBeCloseTo(ring.at(-1)!.lat)
    const expected = (Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + 420)) * 180) / Math.PI
    expect(ring[0]!.lat).toBeCloseTo(expected)
  })

  it('treats a negative altitude as on the ground', () => {
    expect(footprintRing({ lat: 10, lon: 10 }, -5)[0]).toEqual({ lat: 10, lon: 10 })
  })

  it('builds the fill from concentric circles out to the edge', () => {
    const rings = footprintRings({ lat: 0, lon: 0 }, 420)
    expect(rings).toHaveLength(24)
    expect(rings.at(-1)).toEqual(footprintRing({ lat: 0, lon: 0 }, 420))
    expect(rings[0]![0]!.lat).toBeLessThan(rings[1]![0]!.lat)
  })
})

describe('forwardTrackFade', () => {
  it('runs from full at the start to nothing at the end, never rising', () => {
    const fade = forwardTrackFade(101)
    expect(fade).toHaveLength(101)
    expect(fade[0]).toBe(1)
    expect(fade.at(-1)).toBe(0)
    for (let index = 1; index < fade.length; index++) {
      expect(fade[index]!).toBeLessThanOrEqual(fade[index - 1]!)
    }
  })

  it('eases: flat at both ends, halfway at the middle', () => {
    const fade = forwardTrackFade(101)
    expect(fade[50]).toBeCloseTo(0.5)
    // A smoothstep barely moves over its first and last steps, so neither end has a corner.
    expect(1 - fade[1]!).toBeLessThan(0.001)
    expect(fade[99]!).toBeLessThan(0.001)
    expect(fade[49]! - fade[50]!).toBeGreaterThan(1 - fade[1]!)
  })

  it('has no steps big enough to show: neighbours differ by at most two per cent', () => {
    const fade = forwardTrackFade(1081)
    for (let index = 1; index < fade.length; index++) {
      expect(fade[index - 1]! - fade[index]!).toBeLessThan(0.02)
    }
  })

  it('leaves a line too short to fade at full strength', () => {
    expect(forwardTrackFade(1)).toEqual([1])
    expect(forwardTrackFade(0)).toEqual([])
  })
})

describe('joinOrbits', () => {
  const orbit = (from: number, to: number): Vector3[] =>
    Array.from({ length: to - from + 1 }, (_, step) => new Vector3(from + step, 0, 0))

  it('joins orbits end to start, dropping each repeated joining point', () => {
    const joined = joinOrbits([orbit(0, 3), orbit(3, 6), orbit(6, 9)])
    expect(joined.map((point) => point.x)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('keeps a single orbit whole and returns nothing for none', () => {
    expect(joinOrbits([orbit(0, 2)]).map((point) => point.x)).toEqual([0, 1, 2])
    expect(joinOrbits([])).toEqual([])
  })
})

describe('SatelliteLayer', () => {
  it('draws the selected satellite’s orbits, drop line, footprint and marker', () => {
    layer.setSatellites([satellite()])
    // The flown orbit, the orbits ahead as one line, the drop line and the
    // footprint outline.
    expect(lines()).toHaveLength(4)
    // The footprint fill and its fainter cone of sight.
    expect(fills()).toHaveLength(2)
    const opacities = lines().map(({ material }) => material.opacity)
    expect(opacities.slice(0, 2)).toEqual([0.22, 0.8])
    expect(lines()[0]!.material.dashSize).toBe(0.4)
    expect(lines()[0]!.material.gapSize).toBe(1.8)
    expect(lines()[0]!.material.dashed).toBe(true)
    expect(lines()[1]!.material.dashed).toBe(false)
    expect(lines()[0]!.material.color.getHex()).toBe(0xc8ff00)
    const element = marker()
    expect(element.classList).toContain('globe-sat--active')
    expect(element.textContent).toBe('ISS (ZARYA)420 KM')
    expect(element.querySelector('.iss-label')).not.toBeNull()
  })

  /** A full-length orbit (the backend sends 361 points), each starting where the one before ends. */
  function longOrbit(index: number) {
    return {
      index,
      points: Array.from({ length: 361 }, (_, step) => [index * 90 + step / 4, 0, 420] as const),
    } as GlobeSatellite['orbits'][number]
  }

  /** A line's per-segment fade attributes (start and end of each segment). */
  function segmentFades(line: Line2): { starts: number[]; ends: number[] } {
    const start = line.geometry.getAttribute('instanceFadeStart')
    const end = line.geometry.getAttribute('instanceFadeEnd')
    return {
      starts: Array.from({ length: start.count }, (_, index) => start.getX(index)),
      ends: Array.from({ length: end.count }, (_, index) => end.getX(index)),
    }
  }

  it('draws the orbits ahead as one line that fades smoothly to nothing', () => {
    layer.setSatellites([satellite({ orbits: [0, 1, 2, 3].map(longOrbit) })])
    // Flown, ahead, drop line, footprint outline: no separate pieces any more.
    expect(lines()).toHaveLength(4)
    const ahead = lines()[1]!.line
    // Orbits 1-3 joined, each shared joining point drawn once: 3 × 361 − 2 points.
    expect(ahead.geometry.getAttribute('instanceStart').count).toBe(3 * 361 - 3)
    const { starts, ends } = segmentFades(ahead)
    expect(starts).toHaveLength(3 * 361 - 3)
    expect(starts[0]).toBe(1)
    expect(ends.at(-1)).toBe(0)
    for (let index = 0; index < starts.length; index++) {
      // Each segment ends where the next begins, and never brightens.
      expect(ends[index]!).toBeLessThanOrEqual(starts[index]!)
      if (index > 0) expect(starts[index]).toBe(ends[index - 1])
    }
    // The fade scales the line's own opacity, which the fade-in/out animates.
    expect(lines()[1]!.material.opacity).toBe(0.8)
  })

  it('joins the orbits ahead in order, whatever order they arrive in', () => {
    layer.setSatellites([satellite({ orbits: [3, 0, 2, 1].map(longOrbit) })])
    const ahead = lines()[1]!.line
    const firstPoint = new Vector3().fromBufferAttribute(
      ahead.geometry.getAttribute('instanceStart') as unknown as BufferAttribute,
      0,
    )
    // Orbit 1's first point (longitude 90), not orbit 3's.
    expect(
      firstPoint.distanceTo(latLonToVector(0, 90, altitudeToHeight(420, GLOBE_RADIUS))),
    ).toBeLessThan(1e-4) // float32 positions
  })

  it('draws an added satellite’s orbits the same way', () => {
    layer.setSatellites([satellite({ active: false, orbits: [0, 1, 2, 3].map(longOrbit) })])
    expect(lines()).toHaveLength(4)
    expect(segmentFades(lines()[1]!.line).ends.at(-1)).toBe(0)
  })

  it('draws only the flown orbit when none ahead has two points, and only the ones ahead with no flown orbit', () => {
    layer.setSatellites([
      satellite({
        orbits: [
          {
            index: 0,
            points: [
              [0, 0, 420],
              [5, 5, 420],
            ],
          },
          { index: 1, points: [[10, 0, 420]] },
        ],
      }),
    ])
    expect(lines()).toHaveLength(3)
    expect(lines()[0]!.material.dashed).toBe(true)
    layer.setSatellites([satellite({ orbits: [1, 2].map(longOrbit) })])
    expect(lines()).toHaveLength(3)
    expect(lines()[0]!.material.dashed).toBe(false)
    expect(lines()[0]!.line.geometry.getAttribute('instanceFadeStart')).toBeDefined()
  })

  describe('per-point fade in the line shader', () => {
    /** Runs a material's shader hook over three's real wide-line shaders. */
    function compiled(material: LineMaterial): { vertexShader: string; fragmentShader: string } {
      const shader = {
        vertexShader: material.vertexShader,
        fragmentShader: material.fragmentShader,
      }
      material.onBeforeCompile(
        shader as unknown as Parameters<LineMaterial['onBeforeCompile']>[0],
        {} as never,
      )
      return shader
    }

    it('feeds each point’s fade into the line’s alpha', () => {
      layer.setSatellites([satellite()])
      const material = lines()[1]!.material
      const { vertexShader, fragmentShader } = compiled(material)
      expect(vertexShader).toContain('attribute float instanceFadeStart;')
      expect(vertexShader).toContain('attribute float instanceFadeEnd;')
      expect(vertexShader).toContain(
        'vFade = ( position.y < 0.5 ) ? instanceFadeStart : instanceFadeEnd;',
      )
      expect(fragmentShader).toContain('varying float vFade;')
      // If three's shader text changes, the replacement must not silently miss.
      expect(fragmentShader).toContain('gl_FragColor = vec4( diffuseColor.rgb, alpha * vFade );')
      expect(fragmentShader).not.toContain('gl_FragColor = vec4( diffuseColor.rgb, alpha );')
      // Its own program, so plain lines keep theirs.
      expect(material.customProgramCacheKey()).toBe('point-fade')
    })

    it('leaves every other line’s shader alone', () => {
      layer.setSatellites([satellite()])
      for (const index of [0, 2, 3]) {
        const material = lines()[index]!.material
        const { fragmentShader } = compiled(material)
        expect(fragmentShader).not.toContain('vFade')
        expect(material.customProgramCacheKey()).not.toBe('point-fade')
        expect(lines()[index]!.line.geometry.getAttribute('instanceFadeStart')).toBeUndefined()
      }
    })
  })

  it('draws each line through its own stencil value, so no pixel is drawn twice', () => {
    layer.setSatellites([satellite()])
    const references = lines().map(({ material }) => material.stencilRef)
    expect(new Set(references).size).toBe(references.length)
    for (const { material } of lines()) {
      expect(material.stencilWrite).toBe(true)
      expect(material.stencilFunc).toBe(NotEqualStencilFunc)
      expect(material.stencilZPass).toBe(ReplaceStencilOp)
      expect(material.stencilRef).toBeGreaterThanOrEqual(1)
      expect(material.stencilRef).toBeLessThanOrEqual(255)
    }
  })

  it('cycles the stencil values within the 8-bit buffer', () => {
    // Enough redraws to use every value more than once.
    for (let round = 0; round < 50; round++) layer.setSatellites([satellite()])
    for (const { material } of lines()) {
      expect(material.stencilRef).toBeGreaterThanOrEqual(1)
      expect(material.stencilRef).toBeLessThanOrEqual(255)
    }
  })

  it('draws another satellite in white, with its orbits', () => {
    layer.setSatellites([satellite({ noradId: '48274', name: 'CSS', active: false })])
    expect(lines()).toHaveLength(4)
    expect(lines()[0]!.material.color.getHex()).toBe(0xffffff)
    expect(marker('48274').classList).not.toContain('globe-sat--active')
  })

  it('skips an orbit of fewer than two points', () => {
    layer.setSatellites([satellite({ orbits: [{ index: 1, points: [[0, 0, 420]] }] })])
    expect(lines()).toHaveLength(2)
  })

  it('keeps the marker element across a redraw and rebuilds the lines', () => {
    layer.setSatellites([satellite()])
    const element = marker()
    const before = lines().map(({ line }) => line)
    layer.setSatellites([satellite({ altKm: 430, active: false })])
    expect(marker()).toBe(element)
    expect(element.textContent).toBe('ISS (ZARYA)430 KM')
    expect(element.classList).not.toContain('globe-sat--active')
    for (const line of before) expect(scene.getObjectById(line.id)).toBeUndefined()
    expect(overlay.querySelectorAll('.globe-sat')).toHaveLength(1)
  })

  it('shows and hides the orbits and footprints, now and for satellites drawn later', () => {
    layer.setTrackOwner('25544')
    layer.setSatellites([satellite()])
    layer.setTrackVisible(false)
    layer.setFootprintVisible(false)
    const orbitLines = lines().slice(0, 2)
    for (const { line } of orbitLines) expect(line.visible).toBe(false)
    layer.setSatellites([satellite(), satellite({ noradId: '2', active: false })])
    // A line shows only if it and every group above it is visible.
    const shown = (line: Line2): boolean => {
      for (let node: Object3D | null = line; node; node = node.parent) {
        if (!node.visible) return false
      }
      return true
    }
    // Only the two drop lines are left showing; orbits and footprints are hidden.
    expect(lines().filter(({ line }) => shown(line))).toHaveLength(2)
    layer.setTrackVisible(true)
    layer.setFootprintVisible(true)
    // The track owner's two orbit lines, plus both drop lines and footprint
    // outlines; the other satellite's orbits stay hidden.
    expect(lines().filter(({ line }) => shown(line))).toHaveLength(2 + 2 + 2)
  })

  it('draws the selected satellite in sage on GREEN CAMO', () => {
    document.documentElement.dataset.mapTheme = 'green-camo'
    try {
      layer.setSatellites([satellite({ active: true })])
      expect(lines()[0]!.material.color.getHex()).toBe(0x8db39c)
    } finally {
      delete document.documentElement.dataset.mapTheme
    }
  })

  describe('one ground track at a time', () => {
    const LIME = 0xc8ff00
    const WHITE = 0xffffff
    /** How many lines of a colour are switched on (orbits plus the drop line). */
    const visibleLines = (colour: number): number =>
      lines().filter(({ line, material }) => line.visible && material.color.getHex() === colour)
        .length
    const twoSatellites = () => [
      satellite(),
      satellite({ noradId: '48274', name: 'CSS', active: false }),
    ]

    it('shows no orbits until a satellite is given the track', () => {
      layer.setSatellites(twoSatellites())
      // Only each satellite's drop line.
      expect(visibleLines(LIME)).toBe(1)
      expect(visibleLines(WHITE)).toBe(1)
    })

    it('shows only the track owner’s orbits, and moves them with the owner', () => {
      layer.setSatellites(twoSatellites())
      layer.setTrackOwner('25544')
      expect(visibleLines(LIME)).toBe(2 + 1)
      expect(visibleLines(WHITE)).toBe(1)
      layer.setTrackOwner('48274')
      expect(visibleLines(LIME)).toBe(1)
      expect(visibleLines(WHITE)).toBe(2 + 1)
      layer.setTrackOwner(null)
      expect(visibleLines(LIME)).toBe(1)
      expect(visibleLines(WHITE)).toBe(1)
    })

    it('gives the track to its owner when it is drawn after being named', () => {
      layer.setTrackOwner('48274')
      layer.setSatellites(twoSatellites())
      expect(visibleLines(WHITE)).toBe(2 + 1)
      expect(visibleLines(LIME)).toBe(1)
    })

    it('keeps the track with its owner across a redraw', () => {
      layer.setTrackOwner('48274')
      layer.setSatellites(twoSatellites())
      layer.setSatellites(twoSatellites())
      expect(visibleLines(WHITE)).toBe(2 + 1)
      expect(visibleLines(LIME)).toBe(1)
    })

    it('hides even the owner’s orbits while the GROUND TRACK switch is off', () => {
      layer.setSatellites(twoSatellites())
      layer.setTrackOwner('48274')
      layer.setTrackVisible(false)
      expect(visibleLines(WHITE)).toBe(1)
      // Naming another owner while off still shows nothing.
      layer.setTrackOwner('25544')
      expect(visibleLines(LIME)).toBe(1)
      layer.setTrackVisible(true)
      expect(visibleLines(LIME)).toBe(2 + 1)
      expect(visibleLines(WHITE)).toBe(1)
    })

    it('shows nothing for an owner that is not drawn', () => {
      layer.setSatellites(twoSatellites())
      layer.setTrackOwner('99999')
      expect(visibleLines(LIME)).toBe(1)
      expect(visibleLines(WHITE)).toBe(1)
    })
  })

  describe('bracket box', () => {
    const HOVERED = 'globe-sat--hovered'
    const twoSatellites = () => [
      satellite(),
      satellite({ noradId: '48274', name: 'CSS', active: false }),
    ]

    it('frames every satellite, selected or not, with a box the stage can colour', () => {
      layer.setSatellites(twoSatellites())
      for (const noradId of ['25544', '48274']) {
        const stroke = marker(noradId).querySelector('.globe-sat-bracket path')
        expect(stroke?.getAttribute('stroke')).toBe('currentColor')
      }
    })

    it('marks no satellite hovered until one owns the track', () => {
      layer.setSatellites(twoSatellites())
      expect(marker('25544').classList).not.toContain(HOVERED)
      expect(marker('48274').classList).not.toContain(HOVERED)
    })

    it('marks the added track owner hovered, and moves or clears the mark with the owner', () => {
      layer.setSatellites([
        ...twoSatellites(),
        satellite({ noradId: '27607', name: 'SO-50', active: false }),
      ])
      layer.setTrackOwner('48274')
      expect(marker('48274').classList).toContain(HOVERED)
      expect(marker('27607').classList).not.toContain(HOVERED)
      layer.setTrackOwner('27607')
      expect(marker('48274').classList).not.toContain(HOVERED)
      expect(marker('27607').classList).toContain(HOVERED)
      layer.setTrackOwner(null)
      expect(marker('27607').classList).not.toContain(HOVERED)
    })

    it('never marks the selected satellite hovered: its box stays lime', () => {
      layer.setSatellites(twoSatellites())
      layer.setTrackOwner('25544')
      expect(marker('25544').classList).not.toContain(HOVERED)
      expect(marker('25544').classList).toContain('globe-sat--active')
    })

    it('marks an owner hovered when it is drawn after being named, and keeps it across a redraw', () => {
      layer.setTrackOwner('48274')
      layer.setSatellites(twoSatellites())
      expect(marker('48274').classList).toContain(HOVERED)
      layer.setSatellites(twoSatellites())
      expect(marker('48274').classList).toContain(HOVERED)
    })

    it('drops the mark when the hovered satellite becomes the selected one', () => {
      layer.setSatellites(twoSatellites())
      layer.setTrackOwner('48274')
      layer.setSatellites([
        satellite({ active: false }),
        satellite({ noradId: '48274', name: 'CSS', active: true }),
      ])
      expect(marker('48274').classList).not.toContain(HOVERED)
    })
  })

  describe('cone of sight', () => {
    it('runs from the satellite to every point of the footprint’s edge', () => {
      layer.setSatellites([satellite()])
      expect(cones()).toHaveLength(1)
      const geometry = cones()[0]!.geometry
      const positions = geometry.getAttribute('position')
      const apex = new Vector3().fromBufferAttribute(positions, 0)
      const expectedApex = latLonToVector(0, 0, altitudeToHeight(420, GLOBE_RADIUS))
      expect(apex.distanceTo(expectedApex)).toBeLessThan(1e-4)
      // The edge is the footprint ring, lifted to the footprint's height.
      const ring = footprintRing({ lat: 0, lon: 0 }, 420)
      expect(positions.count).toBe(1 + ring.length)
      ring.forEach((point, step) => {
        const vertex = new Vector3().fromBufferAttribute(positions, 1 + step)
        expect(vertex.distanceTo(latLonToVector(point.lat, point.lon, 0.15))).toBeLessThan(1e-4)
      })
      // One triangle from the apex to each pair of neighbouring edge points.
      const indices = Array.from(geometry.getIndex()!.array)
      expect(indices).toHaveLength((ring.length - 1) * 3)
      expect(indices.slice(0, 6)).toEqual([0, 1, 2, 0, 2, 3])
      expect(indices.slice(-3)).toEqual([0, ring.length - 1, ring.length])
    })

    it('fades from dark at the satellite to clear at the footprint, in black', () => {
      layer.setSatellites([satellite()])
      const cone = cones()[0]!
      const colours = cone.geometry.getAttribute('color')
      expect(colours.itemSize).toBe(4)
      expect(colours.getW(0)).toBe(1)
      for (let vertex = 1; vertex < colours.count; vertex++) {
        expect(colours.getW(vertex)).toBe(0)
      }
      for (let vertex = 0; vertex < colours.count; vertex++) {
        expect([colours.getX(vertex), colours.getY(vertex), colours.getZ(vertex)]).toEqual([
          0, 0, 0,
        ])
      }
      // White material, so the per-corner black is what shows.
      expect(cone.material.color.getHex()).toBe(0xffffff)
      expect(cone.material.transparent).toBe(true)
      expect(cone.material.depthWrite).toBe(false)
      expect(cone.material.side).toBe(DoubleSide)
    })

    it('never darkens the footprint: it shares the fill’s stencil and draws after it', () => {
      layer.setSatellites([satellite()])
      const fill = fillMeshes()[0]!
      const fillMaterial = fill.material as MeshBasicMaterial
      const cone = cones()[0]!
      // The fill always draws, marking its pixels with the shared value.
      expect(fillMaterial.stencilWrite).toBe(true)
      expect(fillMaterial.stencilFunc).toBe(AlwaysStencilFunc)
      expect(fillMaterial.stencilZPass).toBe(ReplaceStencilOp)
      // The cone skips any pixel already holding it (the fill's, or its own other face).
      expect(cone.material.stencilWrite).toBe(true)
      expect(cone.material.stencilRef).toBe(fillMaterial.stencilRef)
      expect(cone.material.stencilFunc).toBe(NotEqualStencilFunc)
      expect(cone.material.stencilZPass).toBe(ReplaceStencilOp)
      expect(fill.renderOrder).toBeLessThan(cone.renderOrder)
      // No wide line shares the value, or the cone would vanish behind it.
      for (const { material } of lines()) {
        expect(material.stencilRef).not.toBe(cone.material.stencilRef)
      }
      // The fill keeps its own transparency.
      expect(fillMaterial.opacity).toBe(0.22)
    })

    it('gives each satellite’s footprint its own stencil value', () => {
      layer.setSatellites([satellite(), satellite({ noradId: '2', active: false })])
      const [first, second] = cones()
      expect(first!.material.stencilRef).not.toBe(second!.material.stencilRef)
    })

    it('fades in and out with its satellite', () => {
      layer.setSatellites([satellite()])
      layer.advanceFades()
      expect(cones()[0]!.material.opacity).toBe(0)
      now = 300
      layer.advanceFades()
      expect(cones()[0]!.material.opacity).toBeCloseTo(0.15)
      now = 600
      layer.advanceFades()
      expect(cones()[0]!.material.opacity).toBeCloseTo(0.3)
    })

    it('shows and hides with the footprint switch, and turns with the satellite', () => {
      layer.setSatellites([satellite()])
      const cone = cones()[0]!
      layer.setFootprintVisible(false)
      expect(shownInScene(cone)).toBe(false)
      layer.setFootprintVisible(true)
      expect(shownInScene(cone)).toBe(true)
      // It sits under the follower group that turns round the globe's centre.
      const follower = cone.parent!.parent!
      expect(follower).toBe(fillMeshes()[0]!.parent!.parent)
      expect(follower.children.some((child) => child instanceof Line2)).toBe(true)
    })

    it('frees its geometry and material when its satellite leaves', () => {
      layer.setSatellites([satellite()])
      const cone = cones()[0]!
      const geometryDispose = vi.spyOn(cone.geometry, 'dispose')
      const materialDispose = vi.spyOn(cone.material, 'dispose')
      layer.setSatellites([])
      now = 600
      layer.advanceFades()
      expect(geometryDispose).toHaveBeenCalled()
      expect(materialDispose).toHaveBeenCalled()
      expect(cones()).toHaveLength(0)
    })
  })

  it('keeps every wide line’s pixel width right as the canvas resizes', () => {
    layer.setSatellites([satellite()])
    layer.setResolution(1024, 768)
    for (const { material } of lines()) expect(material.resolution.toArray()).toEqual([1024, 768])
    layer.setSatellites([satellite({ noradId: '2' })])
    expect(lines().at(-1)!.material.resolution.toArray()).toEqual([1024, 768])
  })

  describe('fades', () => {
    it('fades a new satellite in over 0.6 s, then stops animating', () => {
      layer.setSatellites([satellite()])
      expect(layer.isAnimating()).toBe(true)
      layer.advanceFades()
      expect(marker().style.opacity).toBe('0')
      now = 300
      layer.advanceFades()
      expect(marker().style.opacity).toBe('0.5')
      expect(fills()[0]!.opacity).toBeCloseTo(0.11)
      now = 600
      layer.advanceFades()
      expect(marker().style.opacity).toBe('')
      expect(fills()[0]!.opacity).toBeCloseTo(0.22)
      expect(layer.isAnimating()).toBe(false)
    })

    it('fades a removed satellite out, then frees it', () => {
      layer.setSatellites([satellite()])
      now = 1000
      layer.advanceFades()
      layer.setSatellites([])
      expect(layer.find('25544')).toBeNull()
      expect(layer.isAnimating()).toBe(true)
      now = 1300
      layer.advanceFades()
      expect(marker().style.opacity).toBe('0.5')
      now = 1600
      layer.advanceFades()
      expect(overlay.querySelector('.globe-sat')).toBeNull()
      expect(lines()).toHaveLength(0)
      expect(layer.isAnimating()).toBe(false)
    })

    it('holds a departure until released, then fades it', () => {
      layer.setSatellites([satellite()])
      now = 1000
      layer.advanceFades()
      layer.setSatellites([], true)
      now = 2000
      layer.advanceFades()
      expect(marker().style.opacity).toBe('')
      layer.releaseDepartures()
      now = 2300
      layer.advanceFades()
      expect(marker().style.opacity).toBe('0.5')
      // Releasing again doesn't restart a fade already under way.
      layer.releaseDepartures()
      now = 2600
      layer.advanceFades()
      expect(overlay.querySelector('.globe-sat')).toBeNull()
    })

    it('fades a held departure anyway after three seconds', () => {
      layer.setSatellites([satellite()])
      now = 1000
      layer.advanceFades()
      layer.setSatellites([], true)
      now = 4000
      layer.advanceFades()
      now = 4300
      layer.advanceFades()
      expect(marker().style.opacity).toBe('0.5')
    })

    it('replaces a fading-out copy when the satellite comes straight back', () => {
      layer.setSatellites([satellite(), satellite({ noradId: '2', active: false })])
      now = 1000
      layer.advanceFades()
      layer.setSatellites([satellite({ noradId: '2', active: false })])
      layer.setSatellites([satellite(), satellite({ noradId: '2', active: false })])
      expect(overlay.querySelectorAll('.globe-sat[data-norad-id="25544"]')).toHaveLength(1)
      expect(layer.find('25544')).not.toBeNull()
    })

    it('drops a satellite removed while fading in', () => {
      layer.setSatellites([satellite()])
      layer.setSatellites([])
      now = 100
      layer.advanceFades()
      now = 800
      layer.advanceFades()
      expect(layer.isAnimating()).toBe(false)
    })
  })

  describe('motion', () => {
    const moving = (): GlobeSatellite =>
      satellite({
        path: {
          points: [
            [0, 0, 420],
            [20, 0, 420],
          ],
          stepSeconds: 10,
          startMs: 0,
        },
      })

    it('moves the satellite along its path and turns its footprint with it', () => {
      layer.setSatellites([moving()])
      const projector = projectorOver()
      layer.update(projector, [])
      now = 5000
      expect(layer.advanceMotion(projector, now)).toBe(true)
      expect(layer.find('25544')!.lon).toBeCloseTo(10)
      const follower = lines()[2]!.line.parent as Group
      expect(follower.quaternion.w).toBeLessThan(1)
    })

    it('reports no motion worth a redraw when the marker barely moved', () => {
      layer.setSatellites([moving()])
      const projector = projectorOver()
      layer.update(projector, [])
      now = 1
      expect(layer.advanceMotion(projector, now)).toBe(false)
    })

    it('reports motion when a satellite comes into or goes out of sight', () => {
      layer.setSatellites([moving()])
      const projector = projectorOver()
      // Not yet placed on screen: its first appearance is worth a frame.
      expect(layer.advanceMotion(projector, 0)).toBe(true)
      layer.update(projectorOver(0, 180), [])
      expect(layer.advanceMotion(projector, 0)).toBe(true)
    })

    it('checks the remaining satellites’ positions once one has moved', () => {
      layer.setSatellites([moving(), satellite({ noradId: '2', active: false, path: null })])
      const projector = projectorOver()
      now = 5000
      expect(layer.advanceMotion(projector, now)).toBe(true)
      expect(layer.find('2')!.lon).toBe(0)
    })

    it('treats a marker beyond the far plane as out of sight', () => {
      layer.setSatellites([satellite()])
      const projector = projectorOver()
      layer.update(projector, [])
      vi.spyOn(projector, 'toScreen').mockReturnValue({ x: 400, y: 400, depth: 2 })
      expect(layer.advanceMotion(projector, 0)).toBe(true)
    })
  })

  describe('update', () => {
    it('places near-side markers and reserves their boxes', () => {
      layer.setSatellites([satellite()])
      const reserved: ScreenBox[] = []
      layer.update(projectorOver(), reserved)
      expect(marker().classList).not.toContain('globe-overlay--hidden')
      const [x, y] = marker()
        .style.transform.match(/[\d.]+/g)!
        .map(Number)
      expect(x).toBeCloseTo(400)
      expect(y).toBeCloseTo(400)
      expect(reserved).toHaveLength(1)
    })

    it('hides far-side markers and reserves nothing for them', () => {
      layer.setSatellites([satellite()])
      const reserved: ScreenBox[] = []
      layer.update(projectorOver(0, 180), reserved)
      expect(marker().classList).toContain('globe-overlay--hidden')
      expect(reserved).toEqual([])
    })

    it('keeps moving a fading-out marker without reserving space for it', () => {
      layer.setSatellites([satellite()])
      layer.setSatellites([])
      const reserved: ScreenBox[] = []
      layer.update(projectorOver(), reserved)
      expect(marker().style.transform).toMatch(/^translate\(/)
      expect(reserved).toEqual([])
    })
  })

  describe('pick', () => {
    it('finds the nearest visible marker within the radius', () => {
      layer.setSatellites([
        satellite(),
        satellite({ noradId: '2', lat: 1, lon: 1, active: false }),
        satellite({ noradId: '3', lat: 0, lon: 180, active: false }),
      ])
      const projector = projectorOver()
      expect(layer.pick(projector, 401, 401)).toBe('25544')
      expect(layer.pick(projector, 400 + SATELLITE_PICK_RADIUS_PX + 40, 400)).toBeNull()
      expect(layer.pick(projector, 0, 0, 10_000)).not.toBe('3')
    })

    it('skips a marker beyond the far plane', () => {
      layer.setSatellites([satellite()])
      const projector = projectorOver()
      vi.spyOn(projector, 'toScreen').mockReturnValue({ x: 400, y: 400, depth: 2 })
      expect(layer.pick(projector, 400, 400)).toBeNull()
    })
  })

  it('removes everything, fading or not, on dispose', () => {
    layer.setSatellites([satellite(), satellite({ noradId: '2', active: false })])
    layer.setSatellites([satellite()])
    layer.dispose()
    expect(overlay.children).toHaveLength(0)
    expect(scene.children).toHaveLength(0)
    expect(layer.isAnimating()).toBe(false)
  })
})
