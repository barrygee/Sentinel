import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PerspectiveCamera } from 'three'
import { CameraController } from './cameraController'
import { GlobeProjector } from './globeProjector'
import { attachPointerControls, type PointerCallbacks } from './pointerControls'

/** jsdom has no PointerEvent: an Event carrying the fields the controls read. */
function pointer(
  type: string,
  fields: { x?: number; y?: number; id?: number; kind?: 'mouse' | 'touch' } = {},
): Event {
  const event = new Event(type, { cancelable: true })
  Object.assign(event, {
    clientX: fields.x ?? 0,
    clientY: fields.y ?? 0,
    pointerId: fields.id ?? 1,
    pointerType: fields.kind ?? 'mouse',
  })
  return event
}

function wheel(deltaY: number, deltaMode = 0): Event {
  const event = new Event('wheel', { cancelable: true })
  Object.assign(event, { deltaY, deltaMode, clientX: 10, clientY: 10 })
  return event
}

let canvas: HTMLCanvasElement
let controller: CameraController
let projector: GlobeProjector

function attach(callbacks?: PointerCallbacks): () => void {
  return attachPointerControls(canvas, controller, projector, callbacks)
}

beforeEach(() => {
  canvas = document.createElement('canvas')
  canvas.setPointerCapture = vi.fn()
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 5, top: 5 } as DOMRect)
  controller = new CameraController(
    new PerspectiveCamera(30, 1, 1, 9000),
    { lat: 50, lon: 0, distance: 300 },
    false,
  )
  projector = new GlobeProjector(new PerspectiveCamera())
})

describe('attachPointerControls', () => {
  it('reports a press that did not move as a tap at the canvas point', () => {
    const onTap = vi.fn()
    attach({ onTap })
    canvas.dispatchEvent(pointer('pointerdown', { x: 20, y: 30 }))
    expect(controller.dragging).toBe(true)
    expect(canvas.classList).toContain('globe-canvas--dragging')
    expect(canvas.setPointerCapture).toHaveBeenCalledWith(1)
    canvas.dispatchEvent(pointer('pointermove', { x: 22, y: 31 }))
    canvas.dispatchEvent(pointer('pointerup', { x: 22, y: 31 }))
    expect(onTap).toHaveBeenCalledWith(17, 26, false)
    expect(controller.dragging).toBe(false)
    expect(canvas.classList).not.toContain('globe-canvas--dragging')
  })

  it('turns the globe on a drag and does not tap', () => {
    const onTap = vi.fn()
    attach({ onTap })
    canvas.dispatchEvent(pointer('pointerdown', { x: 20, y: 30 }))
    canvas.dispatchEvent(pointer('pointermove', { x: 120, y: 30 }))
    expect(controller.goal.lon).toBeLessThan(0)
    canvas.dispatchEvent(pointer('pointerup', { x: 120, y: 30 }))
    expect(onTap).not.toHaveBeenCalled()
    // The viewer took control: a new home no longer moves the camera.
    controller.setHome({ lat: 0, lon: 90, distance: 300 })
    expect(controller.goal.lat).toBe(50)
  })

  it('does not tap on a cancelled press', () => {
    const onTap = vi.fn()
    attach({ onTap })
    canvas.dispatchEvent(pointer('pointerdown'))
    canvas.dispatchEvent(pointer('pointercancel'))
    expect(onTap).not.toHaveBeenCalled()
    expect(controller.dragging).toBe(false)
  })

  it('reports hover for a mouse but not for a resting finger, and null on leave', () => {
    const onHover = vi.fn()
    attach({ onHover })
    canvas.dispatchEvent(pointer('pointermove', { x: 15, y: 25 }))
    expect(onHover).toHaveBeenCalledWith({ x: 10, y: 20 })
    onHover.mockClear()
    canvas.dispatchEvent(pointer('pointermove', { x: 15, y: 25, kind: 'touch' }))
    expect(onHover).not.toHaveBeenCalled()
    canvas.dispatchEvent(pointer('pointerleave'))
    expect(onHover).toHaveBeenCalledWith(null)
  })

  it('works without any callbacks', () => {
    attach()
    canvas.dispatchEvent(pointer('pointerdown'))
    canvas.dispatchEvent(pointer('pointerup'))
    canvas.dispatchEvent(pointer('pointermove'))
    canvas.dispatchEvent(pointer('pointerleave'))
    expect(controller.dragging).toBe(false)
  })

  it('follows a touch drag closely and taps on a touch that did not move', () => {
    const onTap = vi.fn()
    attach({ onTap })
    canvas.dispatchEvent(pointer('pointerdown', { x: 20, y: 30, kind: 'touch' }))
    canvas.dispatchEvent(pointer('pointerup', { x: 20, y: 30, kind: 'touch' }))
    expect(onTap).toHaveBeenCalledWith(15, 25, true)
    canvas.dispatchEvent(pointer('pointerdown', { x: 20, y: 30, kind: 'touch' }))
    canvas.dispatchEvent(pointer('pointermove', { x: 120, y: 30, kind: 'touch' }))
    expect(controller.view.lon).toBeLessThan(0)
  })

  it('zooms on a two-finger pinch, and ignores a third finger', () => {
    attach()
    canvas.dispatchEvent(pointer('pointerdown', { id: 1, x: 100, y: 100, kind: 'touch' }))
    canvas.dispatchEvent(pointer('pointerdown', { id: 2, x: 200, y: 100, kind: 'touch' }))
    canvas.dispatchEvent(pointer('pointerdown', { id: 3, x: 300, y: 100, kind: 'touch' }))
    canvas.dispatchEvent(pointer('pointerup', { id: 3, kind: 'touch' }))
    const before = controller.goal.distance
    // Spreading the fingers zooms in.
    canvas.dispatchEvent(pointer('pointermove', { id: 2, x: 300, y: 100, kind: 'touch' }))
    expect(controller.goal.distance).toBeLessThan(before)
    // Lifting a finger ends the pinch; the camera is still being held.
    canvas.dispatchEvent(pointer('pointerup', { id: 2, kind: 'touch' }))
    expect(controller.dragging).toBe(true)
    canvas.dispatchEvent(pointer('pointerup', { id: 1, kind: 'touch' }))
    expect(controller.dragging).toBe(false)
  })

  it('does not pinch two fingers that came down on the same spot', () => {
    attach()
    canvas.dispatchEvent(pointer('pointerdown', { id: 1, x: 100, y: 100, kind: 'touch' }))
    canvas.dispatchEvent(pointer('pointerdown', { id: 2, x: 100, y: 100, kind: 'touch' }))
    const before = controller.goal.distance
    canvas.dispatchEvent(pointer('pointermove', { id: 2, x: 150, y: 100, kind: 'touch' }))
    expect(controller.goal.distance).toBe(before)
  })

  it('zooms toward the point under a wheel, with line-mode wheels scaled up', () => {
    const latLonAt = vi.spyOn(projector, 'latLonAt').mockReturnValue({ lat: 60, lon: 10 })
    attach()
    const pixelWheel = wheel(-100)
    canvas.dispatchEvent(pixelWheel)
    expect(pixelWheel.defaultPrevented).toBe(true)
    expect(latLonAt).toHaveBeenCalledWith(5, 5)
    const afterPixel = controller.goal.distance
    expect(afterPixel).toBeCloseTo(300 * Math.exp(-0.15))
    canvas.dispatchEvent(wheel(1, 1))
    expect(controller.goal.distance).toBeCloseTo(afterPixel * Math.exp(0.05))
  })

  it('removes every listener when detached', () => {
    const onHover = vi.fn()
    const detach = attach({ onHover })
    detach()
    canvas.dispatchEvent(pointer('pointermove'))
    canvas.dispatchEvent(pointer('pointerdown'))
    canvas.dispatchEvent(wheel(-100))
    expect(onHover).not.toHaveBeenCalled()
    expect(controller.dragging).toBe(false)
    expect(controller.goal.distance).toBe(300)
  })
})
