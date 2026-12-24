/**
 * Typed fetch wrappers for `/api/comms/repeaters` — the UK amateur-radio
 * repeater directory, stored and normalised by the backend.
 */
import type { RepeaterDirectory, RepeaterUpdateResult } from '../types/repeaters'

const ENDPOINT = '/api/comms/repeaters'
const UPDATE_ENDPOINT = `${ENDPOINT}/refresh`

const UPDATE_FAILED_MESSAGE = 'Update failed. Your current list is unchanged'

/**
 * Fetch the directory. Resolves to `null` on any failure (offline, 503 when
 * the backend has no copy at all) so the store can keep whatever it last held.
 */
export async function fetchRepeaterDirectory(): Promise<RepeaterDirectory | null> {
  try {
    const response = await fetch(ENDPOINT)
    if (!response.ok) return null
    const payload = (await response.json()) as Partial<RepeaterDirectory>
    if (!Array.isArray(payload.stations)) return null
    return {
      source: payload.source ?? 'bundled',
      fetchedAt: typeof payload.fetchedAt === 'number' ? payload.fetchedAt : null,
      stations: payload.stations,
    }
  } catch {
    return null
  }
}

/**
 * Ask the backend to download the current directory from ukrepeater.net once
 * and store it. Never rejects: a failure resolves with a message to show, and
 * the stored list is as it was.
 */
export async function requestRepeaterUpdate(): Promise<RepeaterUpdateResult> {
  try {
    const response = await fetch(UPDATE_ENDPOINT, { method: 'POST' })
    const body = (await response.json()) as { stations?: unknown; detail?: unknown }
    if (response.ok && typeof body.stations === 'number') {
      return { ok: true, stationCount: body.stations }
    }
    return {
      ok: false,
      message: typeof body.detail === 'string' ? body.detail : UPDATE_FAILED_MESSAGE,
    }
  } catch {
    return { ok: false, message: UPDATE_FAILED_MESSAGE }
  }
}
