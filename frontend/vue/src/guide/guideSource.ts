import { GUIDES, type GuideTexts } from './guides'

/** Where the docs service serves the guides (`services/docs/backend`). */
export const GUIDES_URL = '/api/documentation/guides'

/**
 * Every guide's markdown, from the optional docs service.
 *
 * Throws when the service is absent or down, or answers with anything other
 * than a markdown string for every guide: the page then shows "guide
 * unavailable" rather than a tab with nothing in it.
 */
export async function loadGuides(): Promise<GuideTexts> {
  const response = await fetch(GUIDES_URL)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const body = (await response.json()) as { guides?: unknown }
  const guides = body.guides
  if (typeof guides !== 'object' || guides === null) throw new Error('no guides in the response')
  const received = guides as Record<string, unknown>
  const texts: Partial<GuideTexts> = {}
  for (const { key } of GUIDES) {
    const markdown = received[key]
    if (typeof markdown !== 'string') throw new Error(`guide "${key}" is missing`)
    texts[key] = markdown
  }
  return texts as GuideTexts
}
