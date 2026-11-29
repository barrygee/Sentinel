import { expect, type Page } from '@playwright/test'

/**
 * Unfolds every group on the Settings page shown now. Groups start folded
 * each time Settings opens, so a spec that works with the cards inside them
 * opens them first, as an operator would.
 */
export async function expandSettingsGroups(page: Page): Promise<void> {
  const headings = page.locator('#settings-panel button.settings-group-label')
  await expect(headings.first()).toBeVisible()
  const folded = page.locator('#settings-panel button.settings-group-label[aria-expanded="false"]')
  // Each click removes one from the folded set, so always take the first left.
  while ((await folded.count()) > 0) await folded.first().click()
}
