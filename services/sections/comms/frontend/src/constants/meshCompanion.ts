/**
 * The MeshCore companion radio setting (`comms.meshCompanion`): its shape,
 * defaults and checks. The client-side twin of `backend/platform/mesh_companion.py`,
 * so a mistake is explained beside its field before anything is saved.
 */
import { MESH_HOST_PATTERN } from './meshBrokers'

/** How the radio is reached: Bluetooth, a USB serial device, or a network address. */
export type MeshCompanionTransport = 'ble' | 'serial' | 'tcp'

/** The radio as edited. Its Bluetooth PIN is never part of it. */
export interface MeshCompanion {
  transport: MeshCompanionTransport
  bleAddress: string
  bleName: string
  serialDevice: string
  tcpHost: string
  tcpPort: number
  readMessages: boolean
  enabled: boolean
}

/** The fields that can be wrong, each with the message to show under it. */
export type MeshCompanionErrors = Partial<
  Record<'bleAddress' | 'pin' | 'serialDevice' | 'tcpHost' | 'tcpPort', string>
>

export const DEFAULT_COMPANION_TCP_PORT = 5000

export const MESH_COMPANION_TRANSPORTS: ReadonlyArray<{
  value: MeshCompanionTransport
  label: string
}> = [
  { value: 'ble', label: 'BLUETOOTH' },
  { value: 'serial', label: 'USB' },
  { value: 'tcp', label: 'NETWORK' },
]

const SERIAL_DEVICE_PATTERN = /^\/dev\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._:-]+)*$/
const PIN_PATTERN = /^\d{6}$/

/** A radio with nothing filled in. */
export function newMeshCompanion(): MeshCompanion {
  return {
    transport: 'ble',
    bleAddress: '',
    bleName: '',
    serialDevice: '',
    tcpHost: '',
    tcpPort: DEFAULT_COMPANION_TCP_PORT,
    readMessages: true,
    enabled: true,
  }
}

/** The stored setting as a radio to edit, or null when none is set. Unset fields are blank. */
export function readMeshCompanion(stored: unknown): MeshCompanion | null {
  if (typeof stored !== 'object' || stored === null) return null
  const filledIn = Object.entries(stored).filter(([, value]) => value !== null)
  return { ...newMeshCompanion(), ...Object.fromEntries(filledIn) }
}

/** The radio as it is saved: text trimmed, and only the fields its connection uses. */
export function tidyMeshCompanion(companion: MeshCompanion): MeshCompanion {
  const { transport, readMessages, enabled } = companion
  const common = { ...newMeshCompanion(), transport, readMessages, enabled }
  if (transport === 'ble') {
    return { ...common, bleAddress: companion.bleAddress, bleName: companion.bleName }
  }
  if (transport === 'serial') return { ...common, serialDevice: companion.serialDevice.trim() }
  return { ...common, tcpHost: companion.tcpHost.trim(), tcpPort: companion.tcpPort }
}

/** A tidied radio as the setting stores it, where an unused field is null rather than blank. */
export function storedMeshCompanion(companion: MeshCompanion): Record<string, unknown> {
  return {
    ...companion,
    bleAddress: companion.bleAddress || null,
    serialDevice: companion.serialDevice || null,
    tcpHost: companion.tcpHost || null,
  }
}

/** Where the radio is, in a few words, or "" while that isn't filled in. */
export function meshCompanionPlace(companion: MeshCompanion): string {
  if (companion.transport === 'ble') return companion.bleName || companion.bleAddress
  if (companion.transport === 'serial') return companion.serialDevice
  return companion.tcpHost && `${companion.tcpHost}:${companion.tcpPort}`
}

/** What is wrong with a tidied radio and the PIN typed for it; empty when it can be saved. */
export function meshCompanionErrors(companion: MeshCompanion, pin: string): MeshCompanionErrors {
  const errors: MeshCompanionErrors = {}
  if (companion.transport === 'ble') {
    if (!companion.bleAddress) errors.bleAddress = 'Scan, then choose your radio'
    if (pin && !PIN_PATTERN.test(pin)) errors.pin = 'A PIN is six digits'
  } else if (companion.transport === 'serial') {
    const device = companion.serialDevice
    if (!SERIAL_DEVICE_PATTERN.test(device) || device.includes('..')) {
      errors.serialDevice = 'Enter the radio’s device, e.g. /dev/ttyUSB0'
    }
  } else {
    if (!MESH_HOST_PATTERN.test(companion.tcpHost)) {
      errors.tcpHost = 'Enter a host name or IP address, without a port'
    }
    const { tcpPort } = companion
    if (!Number.isInteger(tcpPort) || tcpPort < 1 || tcpPort > 65535) {
      errors.tcpPort = 'Enter a port from 1 to 65535'
    }
  }
  return errors
}
