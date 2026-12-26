import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { waitForShellHydration } from './support/hydrationGate'
import { installDefaultMocks } from './support/mockApi'
import { clearPersistedState } from './support/seedStore'

/**
 * Comms MESH: the MeshCore live map's legend and live log. The map
 * canvas is opaque to Playwright, so its layers are covered by the package's
 * unit specs. This suite is for what only a real browser can tell: that things
 * fit beside the sidebar and on a phone, their contrast and target sizes, and
 * the log's way to the map and back.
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

const RELAY_STOP = {
  kind: 'hop',
  namedAs: 'aa',
  publicKey: REPEATER_NODE.publicKey,
  name: 'Hilltop',
  latitude: 54,
  longitude: -2,
  ambiguous: false,
  candidates: [],
}
const PACKET_FACTS = {
  hash: '0123456789abcdef',
  type: 'grp_txt',
  channelName: 'Public',
  message: { senderName: 'Alice', text: 'Anyone about?', senderTimestamp: 0 },
  observationCount: 1,
  firstHeardAt: HEARD_AT,
  lastHeardAt: HEARD_AT,
}
const HEARING = {
  sourceId: 'mqtt:lan',
  observer: { ...RELAY_STOP, kind: 'observer', name: 'Shed' },
  routeType: 'flood',
  path: ['aa'],
  snr: 7,
  rssi: -90,
  receivedAt: HEARD_AT,
  rawHex: '1501aaff',
  route: { meaning: 'travelled', stops: [RELAY_STOP] },
}
const PACKET = { ...PACKET_FACTS, sender: null, destination: null, hearing: HEARING }

/** A MeshCore API with one live source, one node and one packet. */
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
    packets: { packets: [PACKET], hasMore: false },
    [`packets/${PACKET.hash}`]: { ...PACKET_FACTS, details: {}, hearings: [HEARING] },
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

const traffic = (page: Page) => page.getByRole('region', { name: 'Mesh traffic' })

/** Open `/comms/`, choose MESH in the FILTER pane, and wait for its log. */
async function openMesh(page: Page): Promise<void> {
  await page.goto('/comms/')
  await waitForShellHydration(page)
  await page.locator('[data-tab="search"]').click()
  await page.getByRole('button', { name: 'MESH', exact: true }).click()
  await expect(traffic(page)).toBeVisible({ timeout: 10_000 })
}

/** Unfold the choice of list and pick one. */
async function openList(page: Page, name: string): Promise<void> {
  const header = traffic(page).getByRole('button', { name: /^Mesh traffic/ })
  if ((await header.getAttribute('aria-expanded')) === 'false') await header.press('Enter')
  await traffic(page).getByRole('button', { name, exact: true }).click()
}

test.describe('Comms MESH legend', () => {
  const legendHeader = (page: Page) =>
    traffic(page).getByRole('button', { name: 'Legend', exact: true })

  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await mockMeshApi(page)
  })

  test('unfolds above the traffic, within WCAG 2.2 AA in every theme', async ({ page }) => {
    await openMesh(page)
    await expect(traffic(page).getByText('Uncertain hops')).toBeHidden()
    await legendHeader(page).press('Enter')
    await expect(traffic(page)).toContainText(/Heard\s*7/i)
    await expect(traffic(page)).toContainText(/Nodes\s*1/i)
    await expect(
      page.locator('.mesh-legend-section').getByText('Channel message', { exact: true }),
    ).toBeVisible()
    for (const theme of ['dark', 'light', 'night', 'mint']) {
      await page.evaluate((value) => {
        document.documentElement.dataset.mapTheme = value
      }, theme)
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_AA_TAGS)
        .include('.mesh-legend-section')
        .analyze()
      expect(results.violations.map(({ id }) => `${theme}: ${id}`)).toEqual([])
    }
  })

  test('keeps the rail’s buttons dark, and lightens what is open or selected', async ({ page }) => {
    await openMesh(page)
    await page.getByRole('button', { name: 'SCOPES', exact: true }).click()
    // Off the rail, so no button shows its hover colour.
    await page.mouse.move(700, 300)
    const background = (name: string) =>
      page
        .getByRole('button', { name, exact: true })
        .evaluate((element) => getComputedStyle(element).backgroundColor)
    for (const theme of ['dark', 'light', 'night', 'mint']) {
      await page.evaluate((value) => {
        document.documentElement.dataset.mapTheme = value
      }, theme)
      for (const name of ['APRS', 'REPEATERS']) {
        expect(await background(name), `${theme} ${name}`).toBe('rgba(0, 0, 0, 0)')
      }
      const selected = await background('SCOPES')
      expect(selected, theme).not.toBe('rgba(0, 0, 0, 0)')
      expect(await background('MESH'), theme).toBe(selected)
    }
  })

  test('leaves room for the traffic on a phone', async ({ page }) => {
    await openMesh(page)
    await legendHeader(page).click()
    await page.setViewportSize({ width: 375, height: 667 })
    const legend = page.locator('.mesh-legend-section-body')
    expect(
      await legend.evaluate((body) => body.scrollWidth - body.clientWidth),
    ).toBeLessThanOrEqual(0)
    const header = (await traffic(page)
      .getByRole('button', { name: /^Mesh traffic/ })
      .boundingBox())!
    expect(header.y + header.height).toBeLessThanOrEqual(667)
    // The last switch can be reached and used.
    const hops = traffic(page).getByRole('switch', { name: 'Uncertain hops' })
    const before = await hops.getAttribute('aria-checked')
    await hops.click()
    await expect(hops).not.toHaveAttribute('aria-checked', before!)
  })
})

test.describe('Comms MESH live log', () => {
  const packetRow = (page: Page) => traffic(page).getByRole('button', { name: /Anyone about/ })

  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await mockMeshApi(page)
  })

  for (const theme of ['dark', 'light', 'night', 'mint']) {
    test(`has no WCAG 2.2 AA violations in the ${theme} theme`, async ({ page }) => {
      await openMesh(page)
      await page.evaluate((value) => {
        document.documentElement.dataset.mapTheme = value
      }, theme)
      await traffic(page).getByRole('button', { name: 'Packet filters' }).click()
      await packetRow(page).click()
      await expect(traffic(page).getByText('Heard by 1', { exact: true })).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(WCAG_AA_TAGS)
        .include('.mesh-live-log')
        .analyze()
      expect(results.violations.map(({ id }) => id)).toEqual([])
    })
  }

  test('chooses a node to filter by from the keyboard', async ({ page }) => {
    await openMesh(page)
    await traffic(page).getByRole('button', { name: 'Packet filters' }).press('Enter')
    // Typed again until found: the nodes may still be loading.
    await expect(async () => {
      await traffic(page).getByRole('combobox', { name: 'Via' }).fill('')
      await traffic(page).getByRole('combobox', { name: 'Via' }).fill('hill')
      await expect(traffic(page).getByRole('option', { name: /Hilltop/ })).toBeVisible({
        timeout: 500,
      })
    }).toPass()
    await page.keyboard.press('ArrowDown')
    const request = page.waitForRequest(/\/mesh\/packets\?.*via=a{64}/)
    await page.keyboard.press('Enter')
    await request
    await expect(traffic(page).getByRole('combobox', { name: 'Via' })).toHaveValue('Hilltop')
    await expect(packetRow(page)).toBeVisible()
  })

  test('fits a phone, and gets out of the map’s way to replay a packet', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('/comms/')
    await waitForShellHydration(page)
    await page.getByRole('button', { name: 'Toggle map sidebar' }).click()
    await page.getByRole('button', { name: 'MESH', exact: true }).click()

    const pause = (await traffic(page).getByRole('button', { name: 'Pause' }).boundingBox())!
    expect(pause.x + pause.width).toBeLessThanOrEqual(375)
    await expect(page.locator('#comms-side-menu')).toBeHidden()

    await packetRow(page).click()
    await traffic(page).getByRole('button', { name: 'Replay on map' }).click()
    await expect(page.locator('body')).not.toHaveAttribute('data-sidebar-open')
    await expect(page.locator('canvas.maplibregl-canvas')).toBeFocused()
  })
})

test.describe('Comms MESH messages', () => {
  const SENT_MESSAGE = {
    id: 2,
    direction: 'out',
    status: 'acked',
    packetHash: null,
    channelName: null,
    peerPublicKey: 'c'.repeat(64),
    senderName: 'Base',
    text: 'On my way',
    senderTimestamp: Math.floor(HEARD_AT / 1000),
    recordedAt: HEARD_AT,
  }

  /** A radio with the contact Alice, on a browser that hasn't signed in (barney, long enough) yet. */
  async function mockSending(page: Page): Promise<void> {
    let isSignedIn = false
    let messages: unknown[] = []
    await page.route(/\/api\/comms\/mesh\/sending$/, (route) =>
      route.fulfill({
        json: {
          loginSet: true,
          signedIn: isSignedIn,
          scopes: ['northeast', 'wales'],
          radio: {
            defaultScope: '',
            name: 'Base',
            channels: [{ index: 0, name: 'Public', scope: '' }],
            contacts: [{ publicKey: SENT_MESSAGE.peerPublicKey, name: 'Alice' }],
            channelTextBytes: 144,
            directTextBytes: 150,
          },
        },
      }),
    )
    await page.route('**/api/comms/mesh/sending/sign-in', (route) => {
      const login = route.request().postDataJSON() as { username: string; password: string }
      isSignedIn = login.username === 'barney' && login.password === 'long enough'
      return isSignedIn
        ? route.fulfill({ status: 204 })
        : route.fulfill({ status: 403, json: { detail: 'Wrong username or password.' } })
    })
    await page.route(/\/api\/comms\/mesh\/messages(\?|$)/, (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { messages } })
      messages = [SENT_MESSAGE]
      return route.fulfill({ json: SENT_MESSAGE })
    })
  }

  async function openAlice(page: Page): Promise<void> {
    await openMesh(page)
    await openList(page, 'Messages')
    await traffic(page)
      .getByRole('button', { name: /^Alice/ })
      .press('Enter')
  }

  async function violations(page: Page): Promise<string[]> {
    const results = await new AxeBuilder({ page })
      .withTags(WCAG_AA_TAGS)
      .include('.mesh-live-log')
      .analyze()
    return results.violations.map(({ id }) => id)
  }

  test.beforeEach(async ({ page }) => {
    await clearPersistedState(page)
    await installDefaultMocks(page)
    await mockMeshApi(page)
    await mockSending(page)
  })

  test('signs in once and sends a message, from the keyboard', async ({ page }) => {
    await openAlice(page)
    const password = traffic(page).getByLabel('Password')
    await traffic(page).getByLabel('Username').fill('barney')
    await page.keyboard.press('Tab')
    await page.keyboard.type('wrong')
    await page.keyboard.press('Enter')
    await expect(traffic(page).getByRole('alert')).toHaveText('Wrong username or password.')
    await expect(password).toBeFocused()
    await page.keyboard.type('long enough')
    await page.keyboard.press('Enter')
    await expect(traffic(page).getByLabel('Message', { exact: true })).toBeFocused()

    const request = page.waitForRequest(
      (sent) => sent.method() === 'POST' && sent.url().endsWith('/mesh/messages'),
    )
    await page.keyboard.type('On my way')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    expect((await request).postDataJSON()).toEqual({
      text: 'On my way',
      contactKey: SENT_MESSAGE.peerPublicKey,
    })
    await expect(traffic(page).getByRole('log')).toContainText('Delivered')
    await expect(traffic(page).getByLabel('Password')).toHaveCount(0)
  })

  for (const theme of ['dark', 'light', 'night', 'mint']) {
    test(`has no WCAG 2.2 AA violations in the ${theme} theme`, async ({ page }) => {
      await openAlice(page)
      await page.evaluate((value) => {
        document.documentElement.dataset.mapTheme = value
      }, theme)
      expect(await violations(page)).toEqual([])
      await traffic(page).getByLabel('Username').fill('barney')
      await traffic(page).getByLabel('Password').fill('long enough')
      await page.keyboard.press('Enter')
      await traffic(page).getByLabel('Message', { exact: true }).fill('On my way')
      await traffic(page).getByRole('button', { name: 'Transmit', exact: true }).click()
      await expect(traffic(page).getByRole('log')).toContainText('Delivered')
      expect(await violations(page)).toEqual([])
    })
  }

  test('sets the scopes in every theme, within WCAG 2.2 AA', async ({ page }) => {
    const rail = (name: string) => page.getByRole('button', { name, exact: true })
    const pane = (name: string) => page.getByRole('region', { name, exact: true })
    const scan = async (paneClass: string) => {
      const violations: string[] = []
      for (const theme of ['dark', 'light', 'night', 'mint']) {
        await page.evaluate((value) => {
          document.documentElement.dataset.mapTheme = value
        }, theme)
        const results = await new AxeBuilder({ page })
          .withTags(WCAG_AA_TAGS)
          .include(paneClass)
          .analyze()
        violations.push(
          ...results.violations.flatMap(({ id, nodes }) =>
            nodes.map(
              (node) => `${theme}: ${id} on ${String(node.target)}: ${node.any[0]?.message}`,
            ),
          ),
        )
      }
      return violations
    }
    await openMesh(page)
    await rail('SCOPES').click()
    await pane('SCOPES').getByLabel('Username').fill('barney')
    await pane('SCOPES').getByLabel('Password').fill('long enough')
    await page.keyboard.press('Enter')
    await expect(
      pane('SCOPES').getByRole('list', { name: 'Scopes' }).getByRole('listitem'),
    ).toHaveCount(2)
    await expect(pane('SCOPES').getByRole('combobox', { name: 'Scope of Public' })).toBeVisible()
    expect(await scan('.mesh-radio-pane')).toEqual([])

    await rail('MESH').click()
    await openList(page, 'Messages')
    await traffic(page)
      .getByRole('button', { name: /^Public/ })
      .click()
    await traffic(page).getByRole('combobox', { name: 'Scope of Public' }).press('Enter')
    await expect(traffic(page).getByRole('option', { name: 'northeast' })).toBeVisible()
    expect(await scan('.mesh-live-log')).toEqual([])
  })

  test('fits a phone', async ({ page }) => {
    await openAlice(page)
    await page.setViewportSize({ width: 375, height: 667 })
    const button = traffic(page).getByRole('button', { name: 'Sign in' })
    await button.scrollIntoViewIfNeeded()
    const box = (await button.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    expect(box.y + box.height).toBeLessThanOrEqual(667)
  })
})
