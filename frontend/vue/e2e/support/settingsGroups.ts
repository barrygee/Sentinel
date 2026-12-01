import type { Page } from '@playwright/test'

const FOLDED_GROUP = '#settings-panel .settings-group-card-toggle[aria-expanded="false"]'

/**
 * Open every folded group card on the Settings page now showing. Each group
 * card with a heading starts folded (on every visit and section change), so a
 * test that drives a setting opens the cards first, as a person would.
 */
export async function openSettingsGroups(page: Page): Promise<void> {
  await page.locator('#settings-panel .settings-group-card').first().waitFor()
  const folded = page.locator(FOLDED_GROUP)
  while ((await folded.count()) > 0) await folded.first().click()
}

/** Open one folded group card by its heading (MAP, DATA SOURCES…). */
export async function openSettingsGroup(page: Page, heading: string): Promise<void> {
  const toggle = page.locator('#settings-panel .settings-group-card-toggle', {
    hasText: new RegExp(`^${heading}$`),
  })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
}
