import { describe, expect, it, vi } from 'vitest'
import { ZOOM_STEP, type CameraController } from './cameraController'
import { handleGlobeKey } from './keyboardControls'

function fakeController() {
  return {
    panBy: vi.fn(),
    zoomBy: vi.fn(),
    goHome: vi.fn(),
  }
}

describe('handleGlobeKey', () => {
  it.each([
    ['ArrowUp', 5, 0],
    ['ArrowDown', -5, 0],
    ['ArrowLeft', 0, -5],
    ['ArrowRight', 0, 5],
  ])('%s turns the globe', (key, lat, lon) => {
    const controller = fakeController()
    expect(handleGlobeKey(key, controller as unknown as CameraController)).toBe(true)
    expect(controller.panBy).toHaveBeenCalledWith(lat, lon)
  })

  it.each(['+', '='])('%s zooms in', (key) => {
    const controller = fakeController()
    expect(handleGlobeKey(key, controller as unknown as CameraController)).toBe(true)
    expect(controller.zoomBy).toHaveBeenCalledWith(ZOOM_STEP)
  })

  it.each(['-', '_'])('%s zooms out', (key) => {
    const controller = fakeController()
    expect(handleGlobeKey(key, controller as unknown as CameraController)).toBe(true)
    expect(controller.zoomBy).toHaveBeenCalledWith(1 / ZOOM_STEP)
  })

  it.each(['Home', '0'])('%s goes home', (key) => {
    const controller = fakeController()
    expect(handleGlobeKey(key, controller as unknown as CameraController)).toBe(true)
    expect(controller.goHome).toHaveBeenCalled()
  })

  it('leaves any other key alone', () => {
    const controller = fakeController()
    expect(handleGlobeKey('a', controller as unknown as CameraController)).toBe(false)
    expect(controller.panBy).not.toHaveBeenCalled()
    expect(controller.zoomBy).not.toHaveBeenCalled()
    expect(controller.goHome).not.toHaveBeenCalled()
  })
})
