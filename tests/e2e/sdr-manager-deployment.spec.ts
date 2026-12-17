import { test, expect, type Page } from './support/test';
import { isDeployed } from './support/sectionDeployment';
import { isSdrManagerLocalOnly } from './support/appMode';

/**
 * SDR Manager deployment suite (ADR 0007, SDR Manager plan PR 10) — what the
 * browser gets in each app mode, run by every native-smoke leg:
 *
 * SDR Manager-only mode (`local-only-mock`):
 *   1. `/`, and any map-app URL, lands on Settings › SDR Manager.
 *   2. The page is SDR Manager only — its SDRs, then NAME & LOCATION, ACCESS
 *      and CONFIGURATION, with no App Settings page — Settings pinned as the page.
 *   3. It downloads no MapLibre, no map module and no tiles.
 *
 * The full app:
 *   4. There is no Settings › SDR Manager: Settings › SDR lists the Sentinel
 *      hosts exactly when sdr-manager-remote runs, and App Settings › ACCESS
 *      has the SDR Manager password exactly when sdr-manager-local runs.
 *   5. It still downloads MapLibre and draws a map.
 */

/** Requests only a map makes: the MapLibre library, the map component, tiles and sprites. */
const MAP_REQUEST =
    /loadShare__maplibre_mf_2_gl|\/MapLibreMap-[^/]+\.js$|\/api\/offline-map\/(basemap|terrain)\/|\/assets\/sprites?\//;

function recordMapRequests(page: Page): string[] {
    const mapRequests: string[] = [];
    page.on('request', (request) => {
        if (MAP_REQUEST.test(request.url())) mapRequests.push(request.url());
    });
    return mapRequests;
}

/** The headings of the Settings page's group cards, in page order. */
async function groupLabels(page: Page): Promise<string[]> {
    const headings = page.locator('#settings-panel .settings-group-card-heading');
    return (await headings.allTextContents()).map((label) => label.trim());
}

/**
 * Opens every Settings group card. Each card with a heading starts folded, so
 * the settings inside are hidden until its heading is clicked.
 */
async function expandGroups(page: Page): Promise<void> {
    await expect(
        page.locator('#settings-panel .settings-group-card-heading').first(),
    ).toBeVisible();
    const folded = page.locator(
        '#settings-panel .settings-group-card-toggle[aria-expanded="false"]',
    );
    while ((await folded.count()) > 0) await folded.first().click();
}

test.describe('SDR Manager-only mode', () => {
    test.skip(!isSdrManagerLocalOnly, 'the stack runs the full app');

    for (const path of ['/', '/air/', '/settings/air']) {
        test(`${path} lands on Settings › SDR Manager`, async ({ page }) => {
            await page.goto(path);

            await expect(page).toHaveURL(/\/settings\/sdr-manager$/);
            await expect(page.locator('#settings-panel')).toBeVisible();
        });
    }

    test('is one SDR Manager page, with Settings as the page', async ({ page }) => {
        await page.goto('/');

        const panel = page.locator('#settings-panel');
        await expect(panel).toHaveAttribute('role', 'region');
        await expect(page.locator('header#nav')).not.toContainText('SDR MANAGER ONLY');
        await expect(page.locator('#settings-panel .settings-nav-item')).toHaveCount(1);
        await expect(
            page.getByRole('button', { name: /^SDR Manager( ?\(needs attention\))?$/ }),
        ).toBeVisible();
        await expect(page.getByRole('button', { name: 'App Settings', exact: true })).toHaveCount(
            0,
        );
        // This machine's SDRs first, then the groups the full app ends App Settings with.
        await expect
            .poll(() => groupLabels(page))
            .toEqual(['DEVICES', 'NAME & LOCATION', 'ACCESS', 'CONFIGURATION']);
        await expandGroups(page);
        await expect(panel.getByRole('button', { name: 'Hotspot', exact: true })).toHaveCount(1);
        // Nothing of the map app: no section nav, no footer, no map.
        await expect(page.locator('nav#nav-right')).toHaveCount(0);
        await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(0);
    });

    test('sends an old App Settings link to the SDR Manager page', async ({ page }) => {
        await page.goto('/settings/app');

        await expect(page).toHaveURL(/\/settings\/sdr-manager$/);
    });

    test('downloads no MapLibre, no map module and no tiles', async ({ page }) => {
        const mapRequests = recordMapRequests(page);
        await page.goto('/');
        // Core's cards — where the map's own settings would be, were they offered — are on this page.
        await expect.poll(() => groupLabels(page)).toContain('NAME & LOCATION');
        await page.waitForLoadState('networkidle');

        expect(mapRequests).toEqual([]);
    });
});

test.describe('the full app', () => {
    test.skip(isSdrManagerLocalOnly, 'the stack runs SDR Manager-only mode');

    test('Settings › SDR lists Sentinel hosts and this machine only when their services run', async ({
        page,
    }) => {
        test.skip(!isDeployed('sdr'), 'no SDR section, so no Settings › SDR');
        await page.goto('/settings/sdr');
        await expandGroups(page);

        const panel = page.locator('#settings-panel');
        // Radios added by IP and port need no SDR Manager service at all.
        await expect(
            panel.getByRole('heading', { name: 'Non-Sentinel SDR Devices' }),
        ).toBeVisible();
        await expect(panel.getByRole('heading', { name: 'Sentinel Hosts' })).toHaveCount(
            isDeployed('sdr-manager-remote') ? 1 : 0,
        );
        await expect.poll(() => groupLabels(page)).toContain('DEVICES');
        // This machine's password and settings file are in App Settings, not here.
        expect(await groupLabels(page)).not.toContain('ACCESS');
        // The full app has no SDR Manager page of its own.
        await expect(
            page.getByRole('button', { name: /^SDR Manager( ?\(needs attention\))?$/ }),
        ).toHaveCount(0);
        await page.goto('/settings/app');
        // ACCESS (Secure Connection) and CONFIGURATION (Export All) are core's, so always there.
        await expect.poll(() => groupLabels(page)).toContain('ACCESS');
        expect(await groupLabels(page)).toContain('CONFIGURATION');
        await expandGroups(page);
        await expect(
            panel.getByRole('button', { name: 'SDR Manager Password', exact: true }),
        ).toHaveCount(isDeployed('sdr-manager-local') ? 1 : 0);
        // The hotspot is SDR Manager-only mode's.
        await expect(panel.getByRole('button', { name: 'Hotspot', exact: true })).toHaveCount(0);
    });

    test('still downloads MapLibre and draws a map', async ({ page }) => {
        const mapRequests = recordMapRequests(page);
        // Settings › App Settings' Offline Maps area map, built while Settings
        // is open. It is the one map every leg has: the SDR section (the only
        // one some legs deploy) has no map, and a fresh install has no tiles,
        // so the section maps show their card instead.
        await page.goto('/settings/app');

        const canvas = page.locator('canvas.maplibregl-canvas').first();
        await expect(canvas).toBeAttached({ timeout: 30_000 });
        expect(mapRequests.some((url) => /loadShare__maplibre_mf_2_gl/.test(url))).toBe(true);
        expect(mapRequests.some((url) => /\/MapLibreMap-[^/]+\.js$/.test(url))).toBe(true);
    });

    test('shows only the no-map-tiles card on a map section of a fresh install', async ({
        page,
    }) => {
        // No install ships map tiles, so a map section opens on the card, with
        // nothing of the section mounted behind it.
        const mapSection = ['air', 'sea', 'land'].find((sectionId) => isDeployed(sectionId));
        test.skip(!mapSection, 'no map section in this leg');
        await page.goto(`/${mapSection}/`);

        await expect(page.getByText('No map tiles downloaded.')).toBeVisible({ timeout: 30_000 });
        await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(0);
    });
});
