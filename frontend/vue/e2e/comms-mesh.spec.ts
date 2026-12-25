import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState } from './support/seedStore'

/**
 * Comms MESH: the MeshCore live map's status strip and legend. The map canvas
 * is opaque to Playwright, so its layers are covered by the package's unit
 * specs. This suite is for what only a real browser can tell: that the box fits
 * beside the sidebar and on a phone, and its contrast and target sizes.
 */

const WCAG_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const HEARD_AT = Date.now()

const REPEATER_NODE = {
  publicKey: 'a'.repeat(64),
  name: 'Hilltop',
  role: 'repeater',
  latitude: 54,
  longitude: -2,
  firstHeardAt: HEARD_AT,
  lastHeardAt: HEARD_AT,
  lastActiveAt: HEARD_AT,
}

/** A MeshCore API with one live source and one node. */
async function mockMeshApi(page: Page): Promise<void> {
  const answers: Record<string, unknown> = {
    status: {
      configured: true,
      configError: null,
      sources: [
        {
          id: 'mqtt:lan',
          kind: 'mqtt',
          label: 'Shed',
          state: 'live',
          error: null,
          packets: 7,
          lastPacketAt: HEARD_AT,
          nextAttemptAt: null,
          passwordSet: false,
        },
      ],
    },
    nodes: { nodes: [REPEATER_NODE] },
    links: { links: [] },
    packets: { packets: [], hasMore: false },
  }
  for (const [path, answer] of Object.entries(answers)) {
    await page.route(new RegExp(`/api/comms/mesh/${path}(\\?|$)`), (route) =>
      route.fulfill({ json: answer }),
    )
  }
  await page.route('**/api/comms/mesh/live/stream', (route) =>
    route.fulfill({ contentType: 'text/event-stream', body: ': connected\n\n' }),
  )
}

const meshKey = (page: Page) => page.getByRole('region', { name: 'Mesh status and legend' })

/** Open `/comms/`, choose MESH in the FILTER pane, and wait for the box. */
async function openMesh(page: Page): Promise<void> {
  await page.goto('/comms/')
  await waitForShellHydration(page)
  await page.locator('[data-tab="search"]').click()
  await page.getByRole('button', { name: 'MESH', exact: true }).click()
  await expect(meshKey(page)).toBeAttached({ timeout: 10_000 })
}

test.describe('Comms MESH status and legend', () => {
  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await mockMeshApi(page)
  })

  test('shows the mesh’s figures beside the open sidebar', async ({ page }) => {
    await openMesh(page)
    await expect(meshKey(page)).toContainText(/Heard\s*7/i)
    await expect(meshKey(page)).toContainText(/Nodes\s*1/i)
    const pane = (await page.locator('#msb-pane-search').boundingBox())!
    const box = (await meshKey(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(pane.x + pane.width)
  })

  test('the legend opens from the keyboard and has no WCAG 2.2 AA violations', async ({ page }) => {
    await openMesh(page)
    const legendButton = meshKey(page).getByRole('button', { name: 'Legend' })
    await legendButton.focus()
    await page.keyboard.press('Enter')
    await expect(legendButton).toHaveAttribute('aria-expanded', 'true')
    await expect(meshKey(page).getByText('Channel message')).toBeVisible()

    const results = await new AxeBuilder({ page })
      .withTags(WCAG_AA_TAGS)
      .include('.comms-mesh-key')
      .analyze()
    expect(results.violations.map(({ id }) => id)).toEqual([])
  })

  test('fits a phone’s screen with the legend open', async ({ page }) => {
    await openMesh(page)
    await page.setViewportSize({ width: 375, height: 667 })
    // By script: on a phone the open sidebar covers the map, the box included.
    await meshKey(page)
      .getByRole('button', { name: 'Legend' })
      .evaluate((button: HTMLElement) => button.click())
    const box = (await meshKey(page).boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(667)
  })
})
