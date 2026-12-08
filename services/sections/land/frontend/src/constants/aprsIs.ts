/**
 * Land's APRS-IS settings, client side: the defaults shown before the stored
 * values load, and the same validation rules the backend applies
 * (`backend/platform/aprs_is_settings.py`), so APPLY CHANGES never stages a
 * value the backend would refuse.
 */

/** The APRS-IS core rotation on its user-filter port; used when the server is left blank. */
export const DEFAULT_APRS_IS_SERVER = 'rotate.aprs2.net:14580'
/** How far around the Range Origin the feed reaches when nothing is set (km). */
export const DEFAULT_APRS_RANGE_KM = 100
export const APRS_RANGE_MIN_KM = 1
export const APRS_RANGE_MAX_KM = 500

/**
 * How often the Land map fetches APRS traffic while online (seconds); the
 * APRS-IS feed itself is a stream and never waits on this. Off grid the map
 * keeps the fixed {@link OFFGRID_REFRESH_INTERVAL_S}.
 */
export const DEFAULT_REFRESH_INTERVAL_S = 5
export const REFRESH_INTERVAL_MIN_S = 5
export const REFRESH_INTERVAL_MAX_S = 60
/** The map's refresh interval off grid, where traffic comes from the SDR. */
export const OFFGRID_REFRESH_INTERVAL_S = 5

/** A stored interval clamped to the bounds the backend accepts, or null when it isn't a number. */
export function refreshIntervalInForce(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.min(Math.max(Math.round(value), REFRESH_INTERVAL_MIN_S), REFRESH_INTERVAL_MAX_S)
}

const SERVER_PATTERN = /^([A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?):(\d{1,5})$/
const CALLSIGN_PATTERN = /^[A-Z0-9]{3,6}(?:-(?:[0-9]|1[0-5]|[A-Z0-9]{1,2}))?$/
const MAX_LOGIN_LENGTH = 9

/** Why `text` can't be saved as the APRS-IS server, or null when it can (blank = default). */
export function aprsIsServerError(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const match = SERVER_PATTERN.exec(trimmed)
  const port = match ? Number(match[2]) : 0
  if (!match || port < 1 || port > 65535) {
    return 'Use host:port, e.g. rotate.aprs2.net:14580'
  }
  return null
}

/** Direwolf's default KISS-over-TCP port, shown as the example address. */
export const DEFAULT_KISS_TCP_PORT = 8001

/** Why `text` can't be saved as the KISS TNC address, or null when it can (blank = none). */
export function aprsKissServerError(text: string): string | null {
  const trimmed = text.trim()
  if (!trimmed) return null
  const match = SERVER_PATTERN.exec(trimmed)
  const port = match ? Number(match[2]) : 0
  if (!match || port < 1 || port > 65535) {
    return `Use host:port, e.g. 192.168.1.20:${DEFAULT_KISS_TCP_PORT}`
  }
  return null
}

/** Why `text` can't be saved as the APRS-IS callsign, or null when it can (blank = none). */
export function aprsCallsignError(text: string): string | null {
  const trimmed = text.trim().toUpperCase()
  if (!trimmed) return null
  if (trimmed.length > MAX_LOGIN_LENGTH || !CALLSIGN_PATTERN.test(trimmed)) {
    return 'Use a callsign with an optional SSID, e.g. M0ABC or M0ABC-10'
  }
  return null
}
