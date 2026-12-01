/**
 * The getting-started guides: one per way of running Sentinel, shown as tabs
 * on the `/getting-started/<guide>` page. The markdown is the docs service's
 * (`docs/getting-started/<key>.md`); this is only what the shell needs to
 * name and order the tabs.
 */

/** The guides, in tab order. */
export const GUIDES = [
  { key: 'full-sentinel', tabLabel: 'Sentinel' },
  { key: 'sdr-manager-only', tabLabel: 'SDR Manager only' },
] as const

/** A guide's key: its tab, its URL segment and its markdown file's name. */
export type GuideKey = (typeof GUIDES)[number]['key']

/** Every guide's markdown, keyed by guide. */
export type GuideTexts = Record<GuideKey, string>

/** True when `candidate` names one of the guides. */
export function isGuideKey(candidate: string): candidate is GuideKey {
  return GUIDES.some((guide) => guide.key === candidate)
}

/** The id of a guide's tab, which the tab panel showing that guide is labelled by. */
export function guideTabId(guide: GuideKey): string {
  return `guide-tab-${guide}`
}
