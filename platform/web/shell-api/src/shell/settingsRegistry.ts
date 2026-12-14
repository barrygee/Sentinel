import type { SettingItem } from '@sentinel/shell-api/types/settings'

/**
 * Settings registry (docs/plans/section-containers.md §3.6, F3).
 *
 * The Settings panel is core, but most of what it lists belongs to a section:
 * AIR's data sources, SEA's Open Waters token, LAND's APRS channel. Each section
 * registers its nav entry and its items — label, search words and the control
 * that edits it — so the panel and `SettingRow` import no section controls and
 * an absent section's settings simply aren't offered. Core registers the
 * `app` section the same way (`components/shared/settings/appSettings.ts`).
 */

/** A Settings nav entry. */
export interface SettingsSection {
  /** Matches `SettingItem.section`, e.g. 'sea'. */
  key: string
  /** Nav label, e.g. 'SEA' or 'App Settings'. */
  label: string
  /** Nav position; lower first. Items are listed in section order too. */
  order: number
  /**
   * A domain section (air/space/sea/land/sdr) is shown, and searched, only
   * while that domain is enabled. Core's `app` section always is.
   */
  domain: boolean
}

const sections = new Map<string, SettingsSection>()
const items: SettingItem[] = []

function isSameSection(first: SettingsSection, second: SettingsSection): boolean {
  return (
    first.label === second.label && first.order === second.order && first.domain === second.domain
  )
}

/**
 * Registers a nav entry. A key may be registered again only with the identical
 * label, order and domain flag: two remotes can then share one section, each
 * adding its own items (the SDR section and both SDR Manager remotes fill SDR), and
 * whichever loads first creates it. A conflicting re-registration throws.
 */
export function registerSettingsSection(section: SettingsSection): void {
  const existing = sections.get(section.key)
  if (existing === undefined) {
    sections.set(section.key, section)
    return
  }
  if (!isSameSection(existing, section)) {
    throw new Error(`Settings section "${section.key}" is already registered`)
  }
}

/** Registers items, listed in this order within their section. Ids must be unique. */
export function registerSettingItems(newItems: readonly SettingItem[]): void {
  for (const item of newItems) {
    if (items.some((existing) => existing.id === item.id)) {
      throw new Error(`Setting "${item.id}" is already registered`)
    }
    items.push(item)
  }
}

function sectionOrder(key: string): number {
  return sections.get(key)?.order ?? Number.MAX_SAFE_INTEGER
}

/** Every nav entry, in nav order. */
export function getSettingsSections(): SettingsSection[] {
  return [...sections.values()].sort((first, second) => first.order - second.order)
}

/**
 * Every item, grouped by section in nav order, each section's items by
 * `position`, then in registration order.
 */
export function getSettingItems(): SettingItem[] {
  // Array.prototype.sort is stable, so equal positions keep their registration order.
  return [...items].sort(
    (first, second) =>
      sectionOrder(first.section) - sectionOrder(second.section) ||
      (first.position ?? 0) - (second.position ?? 0),
  )
}

/** Test seam: forget every registration. */
export function resetSettingsRegistryForTests(): void {
  sections.clear()
  items.length = 0
}
