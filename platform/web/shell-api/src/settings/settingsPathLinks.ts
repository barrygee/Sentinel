import type { SettingsSection } from '@sentinel/shell-api/shell/settingsRegistry'

/** A run of plain message text. */
export interface PlainMessagePart {
  kind: 'text'
  text: string
}

/** A "Settings → SECTION …" path, and where in Settings it leads. */
export interface SettingsPathMessagePart {
  kind: 'settings-path'
  text: string
  sectionKey: string
  /** The path's second step, which is the page of a section that has pages. */
  page?: string
}

export type SettingsPathMessage = (PlainMessagePart | SettingsPathMessagePart)[]

/**
 * "Settings", then one or more `→` / `›` steps. A step's text stops before the
 * next arrow, sentence punctuation, a dash, or a word that carries the
 * sentence on ("… Settings › SEA to continue"), so only the path is matched.
 */
const SETTINGS_PATH_PATTERN =
  /Settings(?:\s*[→›]\s*[^→›.,;:—()]+?(?=\s*(?:[→›.,;:—()]|$)|\s+(?:to|or|and|then)\b))+/g

/** A matched path's steps after "Settings": "Settings › SEA › AIS SDR" → ["SEA", "AIS SDR"]. */
function stepsOf(path: string): string[] {
  return path
    .split(/[→›]/)
    .slice(1)
    .map((step) => step.trim())
}

/**
 * Splits a notice into plain text and the Settings paths it names, so each
 * path can be drawn as a link to its section.
 *
 * The first step names the section and is matched against the registered nav
 * labels, case ignored ("Settings → AIR" → `air`, "Settings › App Settings ›
 * NAME & LOCATION" → `app`). A path whose section is not registered here —
 * "Settings → SDR Manager" in the full app, where that page does not exist —
 * stays plain text rather than becoming a link to nowhere.
 */
export function splitSettingsPaths(
  message: string,
  sections: readonly SettingsSection[],
): SettingsPathMessage {
  const parts: SettingsPathMessage = []
  let consumedUpTo = 0
  for (const match of message.matchAll(SETTINGS_PATH_PATTERN)) {
    const [sectionLabel, page] = stepsOf(match[0])
    const section = sections.find(
      (candidate) => candidate.label.toLowerCase() === sectionLabel?.toLowerCase(),
    )
    if (!section) continue
    if (match.index > consumedUpTo) {
      parts.push({ kind: 'text', text: message.slice(consumedUpTo, match.index) })
    }
    parts.push({
      kind: 'settings-path',
      text: match[0],
      sectionKey: section.key,
      ...(page === undefined ? {} : { page }),
    })
    consumedUpTo = match.index + match[0].length
  }
  if (consumedUpTo < message.length) {
    parts.push({ kind: 'text', text: message.slice(consumedUpTo) })
  }
  return parts
}
