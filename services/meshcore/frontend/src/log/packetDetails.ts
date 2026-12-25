/** One decoded field of a packet's payload. */
export interface PayloadField {
  label: string
  value: string
}

/** Shown as rows of their own, so not repeated among the fields. */
const SHOWN_ELSEWHERE = new Set(['message', 'channel_name'])

function fieldLabel(name: string): string {
  const words = name.replaceAll('_', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function fieldValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return Array.isArray(value) ? value.join(', ') : String(value)
}

/**
 * The decoded payload as labelled fields, whatever its type. Empty fields are
 * left out: an old packet may lack what a newer decoder reads.
 */
export function payloadFields(details: Record<string, unknown>): PayloadField[] {
  return Object.entries(details)
    .filter(([name, value]) => !SHOWN_ELSEWHERE.has(name) && value !== null && value !== '')
    .filter(([, value]) => (Array.isArray(value) ? value.length > 0 : typeof value !== 'object'))
    .map(([name, value]) => ({ label: fieldLabel(name), value: fieldValue(value) }))
}
