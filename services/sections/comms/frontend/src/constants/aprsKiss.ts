/**
 * Comms's KISS TNC address, client side: the same rule the backend applies
 * (`backend/platform/aprs_kiss_server.py`), so APPLY CHANGES never stages a
 * value the backend would refuse.
 */

const SERVER_PATTERN = /^([A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?):(\d{1,5})$/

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
