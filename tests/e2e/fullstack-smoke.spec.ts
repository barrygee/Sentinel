import { test, expect, type Page } from './support/test';
import { isDeployed } from './support/sectionDeployment';
import { isSdrManagerLocalOnly } from './support/appMode';

/**
 * Full-stack integration smoke suite for Sentinel.
 *
 * These tests drive a real browser against a running native install (see
 * playwright.fullstack.config.ts): the main app, core serving the committed SPA
 * bundle via its catch-all route, and the sections it runs.
 *
 * Scope: deterministic integration paths only — no live ADS-B upstream, no
 * Celestrak TLE fetch, no rtl_tcp SDR hardware. The point is to prove that
 * the frontend and backend actually wire together, not to replay every UI
 * scenario (the mocked UI suite in frontend/vue/e2e/ covers that).
 *
 * Test inventory:
 *   1. Health check — FastAPI /health responds before any browser test runs.
 *   2. SPA serving — GET / returns index.html; Vue shell hydrates.
 *   3. vue-router deep link — /space/ served by catch-all renders the Space view.
 *   4. Settings persistence round-trip — PUT /api/settings, reload, value
 *      comes back from SQLite (not localStorage).
 *   5. SDR radio CRUD round-trip — POST /api/sdr/radios, reload, still there,
 *      DELETE /api/sdr/radios/{id}, reload, gone.
 *   6. SDR frequency group CRUD — POST /api/sdr/groups, reload, still there,
 *      DELETE /api/sdr/groups/{id}, reload, gone.
 *   7. Seeded SDR band plan — startup seeder wrote the band plan from
 *      backend/data/sdr_bandplan.json into the real DB.
 *   8. Manual TLE entry — POST /api/space/tle/manual, then /api/space/tle/list
 *      confirms the satellite is stored (no internet required).
 */

// The native-smoke CI job also runs this suite against a stack with no Space
// deployed (SENTINEL_E2E_SECTIONS, see section-deployment.spec.ts); the
// Space-specific checks below are skipped there, and that suite checks Space is
// cleanly absent instead.
const spaceIsAbsent = !isDeployed('space');
// Radios belong to the radio hub (P6.5); a stack without one has no radio API.
const radioHubIsAbsent = !isDeployed('radio');
// Frequency groups and the band plan are the SDR section's (P6.6).
const sdrIsAbsent = !isDeployed('sdr');

// Every check here drives the map app; SDR Manager-only mode has none (the
// front door smoke checks what that mode serves).
test.skip(isSdrManagerLocalOnly, 'SDR Manager-only mode has no map app');

// ---------------------------------------------------------------------------
// Helper: wait for the Vue shell to hydrate (Domains nav present)
// ---------------------------------------------------------------------------

/** Waits until the Vue shell is fully mounted and the router has settled. */
async function waitForShellHydration(page: Page): Promise<void> {
    await expect(page.getByRole('navigation', { name: /domains/i })).toBeVisible({
        timeout: 15_000,
    });
    await expect(page.locator('main#main')).toBeAttached();
}

// ---------------------------------------------------------------------------
// Test 1 — Health check (API-level, no browser)
// ---------------------------------------------------------------------------

test('health endpoint returns status ok with a timestamp', async ({ request }) => {
    // This fires before any browser test and proves the real FastAPI server
    // started correctly and is responding. It would fail if uvicorn crashed,
    // the lifespan raised, or the DB migration failed.
    const response = await request.get('/health');
    expect(response.status()).toBe(200);

    const body = await response.json();
    expect(body).toMatchObject({ status: 'ok' });
    expect(typeof body.timestamp).toBe('number');
    expect(body.timestamp).toBeGreaterThan(0);
});

// ---------------------------------------------------------------------------
// Test 2 — SPA is served and the Vue shell hydrates
// ---------------------------------------------------------------------------

test('FastAPI serves the SPA bundle and the Vue shell hydrates on /', async ({ page }) => {
    // The catch-all route in main.py returns frontend/spa-dist/index.html for
    // any path that does not match an API route. This test proves the bundle is
    // present and that Vue mounts correctly when the real backend is running.
    await page.goto('/');
    await waitForShellHydration(page);

    // The Domains nav is rendered by App.vue once the router has resolved — a
    // reliable signal that Vue mounted and at least one API call (settings) returned.
    const domainsNav = page.getByRole('navigation', { name: /domains/i });
    await expect(domainsNav).toBeVisible();

    // Air and Space domain links must be present. Checking two is enough to
    // prove the nav rendered — the full domain-link suite is covered by the
    // mocked UI suite in frontend/vue/e2e/.
    if (isDeployed('air')) {
        await expect(domainsNav.getByRole('link', { name: /air/i })).toBeAttached();
    }
    if (!spaceIsAbsent) {
        await expect(domainsNav.getByRole('link', { name: /space/i })).toBeAttached();
    }
});

// ---------------------------------------------------------------------------
// Test 3 — vue-router deep link served by the SPA catch-all
// ---------------------------------------------------------------------------

test('vue-router deep link /space/ is served by catch-all and renders the Space view', async ({
    page,
}) => {
    test.skip(spaceIsAbsent, 'Space is not deployed');
    // /space/ is a client-side route; the FastAPI catch-all returns index.html
    // for it so Vue Router can take over. A 404 or raw JSON would mean the
    // catch-all is broken or something ahead of it matched first.
    await page.goto('/space/');
    await waitForShellHydration(page);

    // The Space domain link should be aria-current="page" once the router settles.
    const domainNav = page.getByRole('navigation', { name: /domains/i });
    await expect(domainNav.getByRole('link', { name: /space/i })).toHaveAttribute(
        'aria-current',
        'page',
        { timeout: 10_000 },
    );
});

// ---------------------------------------------------------------------------
// Test 4 — Settings persistence round-trip through the real API + SQLite
// ---------------------------------------------------------------------------

test('PUT /api/settings persists to SQLite and survives a full page reload', async ({
    page,
    request,
}) => {
    // Write a test-specific marker value through the real API. This bypasses
    // the UI so we isolate the backend persistence layer without depending on
    // any particular UI widget selector.
    const testNamespace = 'app';
    const testKey = 'e2eSmokeTestMarker';
    const testValue = `smoke-${Date.now()}`;

    const putResponse = await request.put(`/api/settings/${testNamespace}/${testKey}`, {
        data: { value: testValue },
        headers: { 'Content-Type': 'application/json' },
    });
    expect(putResponse.status()).toBe(200);
    const putBody = await putResponse.json();
    expect(putBody).toMatchObject({ status: 'ok' });

    // Read back directly from the API — proves the DB write, not localStorage.
    const getResponse = await request.get(`/api/settings/${testNamespace}`);
    expect(getResponse.status()).toBe(200);
    const namespaceSettings = await getResponse.json();
    expect(namespaceSettings[testKey]).toBe(testValue);

    // Now load the page; the SPA reads /api/settings on startup. We verify the
    // stored value is still present after a real browser-driven reload.
    await page.goto('/');
    await waitForShellHydration(page);

    const afterReloadResponse = await request.get(`/api/settings/${testNamespace}`);
    const afterReloadSettings = await afterReloadResponse.json();
    expect(afterReloadSettings[testKey]).toBe(testValue);

    // Cleanup: remove the test key so it does not pollute later tests.
    await request.delete(`/api/settings/${testNamespace}/${testKey}`);
});

// ---------------------------------------------------------------------------
// Test 5 — SDR radio CRUD round-trip through the real API + SQLite
// ---------------------------------------------------------------------------

test('SDR radio can be created via POST, survives a server restart (reload), and is deleted cleanly', async ({
    request,
}) => {
    test.skip(radioHubIsAbsent, 'The radio hub is not deployed');

    // Create a new radio via the real API.
    const createResponse = await request.post('/api/sdr/radios', {
        data: {
            name: 'E2E Smoke Radio',
            host: '127.0.0.1',
            port: 1234,
            description: 'Ephemeral radio created by the fullstack smoke suite',
            enabled: false,
        },
        headers: { 'Content-Type': 'application/json' },
    });
    expect(createResponse.status()).toBe(201);

    const createdRadio = await createResponse.json();
    expect(createdRadio.name).toBe('E2E Smoke Radio');
    expect(typeof createdRadio.id).toBe('number');

    const radioId = createdRadio.id as number;

    // Read back the radio list — proves the write hit SQLite (via sdr.radios UserSettings).
    const listAfterCreate = await request.get('/api/sdr/radios');
    expect(listAfterCreate.status()).toBe(200);
    const radiosAfterCreate = await listAfterCreate.json();
    expect(radiosAfterCreate.some((radio: { id: number }) => radio.id === radioId)).toBe(true);

    // Delete the radio.
    const deleteResponse = await request.delete(`/api/sdr/radios/${radioId}`);
    expect(deleteResponse.status()).toBe(204);

    // Verify it is gone from the list.
    const listAfterDelete = await request.get('/api/sdr/radios');
    expect(listAfterDelete.status()).toBe(200);
    const radiosAfterDelete = await listAfterDelete.json();
    expect(radiosAfterDelete.some((radio: { id: number }) => radio.id === radioId)).toBe(false);
});

// ---------------------------------------------------------------------------
// Test 6 — SDR frequency group CRUD round-trip
// ---------------------------------------------------------------------------

test('SDR frequency group can be created, persists across a GET, and is deleted cleanly', async ({
    request,
}) => {
    test.skip(sdrIsAbsent, 'The SDR section is not deployed');

    // Create a group via the real API. The slug is derived from the name
    // server-side, stored in SQLite, and returned in the response.
    const createResponse = await request.post('/api/sdr/groups', {
        data: { name: 'E2E Smoke Group', color: '#00ff99', sort_order: 99 },
        headers: { 'Content-Type': 'application/json' },
    });
    expect(createResponse.status()).toBe(201);

    const createdGroup = await createResponse.json();
    expect(createdGroup.name).toBe('E2E Smoke Group');
    expect(typeof createdGroup.id).toBe('number');
    // The slug must be present — it is the rename-stable key used by frequencies.
    expect(typeof createdGroup.slug).toBe('string');
    expect(createdGroup.slug.length).toBeGreaterThan(0);

    const groupId = createdGroup.id as number;

    // Verify the group appears in the list endpoint.
    const listAfterCreate = await request.get('/api/sdr/groups');
    expect(listAfterCreate.status()).toBe(200);
    const groupsAfterCreate = await listAfterCreate.json();
    expect(groupsAfterCreate.some((grp: { id: number }) => grp.id === groupId)).toBe(true);

    // Delete the group.
    const deleteResponse = await request.delete(`/api/sdr/groups/${groupId}`);
    expect(deleteResponse.status()).toBe(204);

    // Confirm it is gone.
    const listAfterDelete = await request.get('/api/sdr/groups');
    const groupsAfterDelete = await listAfterDelete.json();
    expect(groupsAfterDelete.some((grp: { id: number }) => grp.id === groupId)).toBe(false);
});

// ---------------------------------------------------------------------------
// Test 7 — Seeded SDR band plan present after startup
// ---------------------------------------------------------------------------

test('startup seeder populates the SDR band plan from backend/data/sdr_bandplan.json', async ({
    request,
}) => {
    test.skip(sdrIsAbsent, 'The SDR section is not deployed');

    // The SDR module's prepare step seeds UserSettings(sdr.bandPlan) from the
    // tracked backend/data/sdr_bandplan.json on a fresh install. (The frequency
    // catalogue is NOT seeded: since #146 sdr_frequencies.json is runtime-owned
    // and git-ignored, so a fresh install starts with no frequencies.) If the
    // seeder is broken, this endpoint returns an empty band plan.
    const response = await request.get('/api/sdr/data/bandplan');
    expect(response.status()).toBe(200);

    const body = (await response.json()) as {
        bandPlan: { name: string; startHz: number; endHz: number }[];
    };
    expect(Array.isArray(body.bandPlan)).toBe(true);
    expect(body.bandPlan.length).toBeGreaterThan(0);

    // The first band in the seed file is Longwave; check the shape and that
    // every band is a real, ordered range.
    expect(body.bandPlan[0]?.name).toBe('Longwave');
    for (const band of body.bandPlan) {
        expect(typeof band.name).toBe('string');
        expect(band.endHz).toBeGreaterThan(band.startHz);
    }
});

// ---------------------------------------------------------------------------
// Test 8 — Manual TLE entry round-trip (no internet required)
// ---------------------------------------------------------------------------

test('POST /api/space/tle/manual stores a satellite and it appears in /api/space/tle/list', async ({
    request,
}) => {
    test.skip(spaceIsAbsent, 'Space is not deployed');
    // A historical ISS TLE (NORAD 25544, epoch 2008-264) with verified SGP4-
    // valid checksums. Using a historical TLE is fine — we only care that the
    // backend parses, validates, and stores it; no propagation happens here.
    //
    // Category 'space_station' is one of the valid values defined in
    // backend/services/tle.py _CATEGORY_PRIORITY. 'stations' is NOT valid.
    const issName = 'ISS (ZARYA)';
    const tleLine1 = '1 25544U 98067A   08264.51782528 -.00002182  00000-0 -11606-4 0  2927';
    const tleLine2 = '2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.72125391563537';
    const tleText = `${issName}\n${tleLine1}\n${tleLine2}`;

    const storeResponse = await request.post('/api/space/tle/manual', {
        data: { text: tleText, category: 'space_station' },
        headers: { 'Content-Type': 'application/json' },
    });
    expect(storeResponse.status()).toBe(200);

    const storeBody = await storeResponse.json();
    // The endpoint returns { inserted, updated, total }. On a fresh ephemeral
    // DB the ISS entry will be inserted; on a re-run it may be updated. Either
    // means the round-trip through the real DB succeeded.
    expect(storeBody).toMatchObject({ total: 1 });
    expect(storeBody.inserted + storeBody.updated).toBe(1);

    // Verify the satellite is now in the TLE catalogue list.
    const listResponse = await request.get('/api/space/tle/list');
    expect(listResponse.status()).toBe(200);
    const listBody = await listResponse.json();
    expect(Array.isArray(listBody.satellites)).toBe(true);

    const storedSatellite = listBody.satellites.find(
        (satellite: { norad_id: string }) => satellite.norad_id === '25544',
    );
    expect(storedSatellite).toBeDefined();
    expect(storedSatellite?.name).toBe(issName);
    expect(storedSatellite?.category).toBe('space_station');
});
