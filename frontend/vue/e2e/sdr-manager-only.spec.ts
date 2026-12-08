import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { openSettingsGroups } from './support/settingsGroups'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState } from './support/seedStore'

/**
 * SDR Manager-only mode's one page (ADR 0007): this machine's SDRs, then the
 * same NAME & LOCATION, ACCESS and CONFIGURATION groups the full app ends App
 * Settings with — and no App Settings page of its own.
 */

const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/** The Settings panel's group headings (not the IMPORT heading inside a card). */
async function groupLabels(page: Page): Promise<string[]> {
  const headings = page.locator('#settings-panel .settings-group-card-heading')
  return (await headings.allTextContents()).map((label) => label.trim())
}

test.describe('SDR Manager-only mode', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    // What core answers in this mode: the mode, and only this machine's remote.
    await page.route('/api/app/mode', (route) =>
      route.fulfill({
        json: { mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' },
      }),
    )
    await page.route('/api/app/sections', (route) =>
      route.fulfill({
        json: {
          sections: [
            {
              id: 'sdr-manager-local',
              kind: 'sdr-manager-local',
              remoteEntry: '/remotes/sdr-manager-local/remoteEntry.js',
            },
          ],
        },
      }),
    )
  })

  test('is one page: the SDRs, then NAME & LOCATION, ACCESS and CONFIGURATION', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/settings\/sdr-manager$/)

    const panel = page.locator('#settings-panel')
    await expect(panel.locator('button.settings-nav-item')).toHaveCount(1)
    // No footer in this mode, so the guide link sits in the top bar.
    await expect(panel.getByRole('link', { name: 'Getting started' })).toHaveCount(0)
    await expect(
      page.locator('#nav').getByRole('link', { name: 'Getting started' }),
    ).toHaveAttribute('href', '/getting-started/')
    await expect(page.getByRole('button', { name: 'App Settings', exact: true })).toHaveCount(0)
    await expect
      .poll(() => groupLabels(page))
      .toEqual(['DEVICES', 'NAME & LOCATION', 'ACCESS', 'CONFIGURATION'])
    await openSettingsGroups(page)
    for (const card of [
      'SDR Manager Password',
      'Allowed Sentinels',
      'Hotspot',
      'SDR Manager Settings File',
    ]) {
      await expect(panel.getByRole('button', { name: card, exact: true })).toHaveCount(1)
    }
    // Folded, it is named by its title alone (no summary beside it).
    await expect(panel.getByRole('button', { name: /^Secure Connection \(HTTPS\)/ })).toHaveCount(1)
    // Only what this mode has: no map settings, no Sentinel settings file.
    await expect(panel.getByText('Theme', { exact: true })).toHaveCount(0)
    await expect(panel.getByText('Export All Settings', { exact: true })).toHaveCount(0)
  })

  test('sends an old App Settings link to the SDR Manager page', async ({ page }) => {
    await page.goto('/settings/app')

    await expect(page).toHaveURL(/\/settings\/sdr-manager$/)
  })

  test('starts with every card folded, none with a summary beside its title', async ({ page }) => {
    await page.goto('/')
    await expect.poll(() => groupLabels(page)).toContain('CONFIGURATION')
    // Every group card with a heading starts folded too.
    const groupToggles = page.locator('#settings-panel .settings-group-card-toggle')
    await expect(groupToggles.first()).toBeVisible()
    for (const expanded of await groupToggles.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('aria-expanded')),
    ))
      expect(expanded).toBe('false')
    await openSettingsGroups(page)

    const toggles = page.locator('#settings-panel .settings-item-toggle')
    await expect(toggles.first()).toBeVisible()
    for (const expanded of await toggles.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('aria-expanded')),
    ))
      expect(expanded).toBe('false')
    await expect(page.locator('.settings-item-summary')).toHaveCount(0)
  })

  test('has no WCAG 2.2 AA violations', async ({ page }) => {
    await page.goto('/')
    await expect.poll(() => groupLabels(page)).toContain('CONFIGURATION')

    const results = await new AxeBuilder({ page })
      .include('#settings-panel')
      .withTags(WCAG_AA_TAGS)
      .analyze()
    expect(results.violations).toEqual([])
  })
})
