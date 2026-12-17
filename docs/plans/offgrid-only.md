# Plan: off grid only

Decision: [ADR 0011](../adr/0011-offgrid-only.md). Drafted and approved 2026-12-14. **Done 2026-12-17:** every session is merged; the PRs are listed in the ADR.

Each session is one PR of at most about 100k tokens, branched off `main`. Merge `main` into a pushed branch rather than rebasing it, and never force-push. Removal PRs delete or adjust the tests of the code they remove. At push time, the owner is asked whether new tests are needed. Every PR keeps the 100% frontend coverage gates, the parity goldens, the e2e suite and native-smoke green.

**Order:** 1, then 2–5 (4 is split into 4a and 4b, in that order) (independent, in any order), then 6 → 7 → 8 → 9 → 10. Sessions 2–5 leave `sourceOverride` and `connectivityMode` in place for session 6. A section without an online source behaves as if it were always off grid.

## Inventory

Paths are listed from the repo root. "Tests" lists the specs that only cover removed code; they are deleted. Other specs named under a session need their online cases removed.

### 1. ADR 0011 and this plan

Docs only. No code changes.

### 2. Air: online ADS-B and quota

- **Backend:**
    - `services/sections/air/backend/sentinel_air/services/online_quota.py`
    - the online source branch in `services/adsb.py`, `adsb_point.py` and `adsb_squawk.py` (online squawk-watch interval)
    - `router.py` and `module.py` (quota routes)
    - `backend/services/upstream_rate_limit.py`, if nothing else uses it
    - `backend/config.py` (online TTLs)
- **Frontend:**
    - `OnlineQuotaNotice.vue`
    - `settings/OnlineQuotaUsageControl.vue` and `settings/OnlineDailyCallLimitControl.vue`
    - the online half of `settings/RefreshIntervalControl.vue` and `settings/SquawkWatchIntervalControl.vue`
    - `composables/useOnlineQuota.ts`
    - `services/onlineQuotaApi.ts` and `onlineQuotaDismissal.ts`
    - the online branches in `AirView.vue`, `settings.ts`, `stores/air.ts`, `composables/useAdsbSourceClaim.ts` and `controls/adsb/adsbParse.ts`
- **Settings:** `air.onlineDataSourceURL`, `onlineDailyCallLimit`, `squawkWatchOnlineIntervalSec`, `refreshIntervalSec` (if it is online only).
- **Tests:**
    - `test_online_quota.py`, `test_adsb_online_quota.py`, `test_adsb_rate_limit_backoff.py`
    - the quota and notice specs
    - online cases in `test_routers_air.py`, `test_adsb_squawk.py`, `test_adsb_receiver_centre.py` and `conftest.py`
    - `frontend/vue/e2e/air.spec.ts` and the Air routes in `e2e/support/mockApi.ts`

### 3. Sea: Open Waters

- **Backend:**
    - `sentinel_sea/services/ais_stream.py` (the whole reader and watchdog)
    - the `/api/sea/ais-key` route and the mode switch in `router.py` (the off-grid decoder path stays)
    - the `sea` entry in `backend/platform/service_access.py` (`read_secret`)
    - `SECRET_SETTING_KEYS` and `_SECRET_SETTING_KEYS` entries
    - `AIS_API_KEY` in `backend/config.py` and `sentinel.env.example`
- **Frontend:**
    - `settings/SeaAisKeyControl.vue` and `settings/SeaCoverageAreaControl.vue`
    - the whole `controls/data-credit/` folder
    - online branches in `SeaMap.vue`, `settings.ts` and `stores/sea.ts`
    - the Open Waters lines in `frontend/vue/src/components/shared/settings/map-credits/mapCredits.ts`
- **Settings:** `sea.onlineUrl`, `aisBoundingBoxes`, `aisApiKey`.
- **The `source` column of `sea_vessel_cache`:** keep it (it is always `sdr`) or drop it from the model. Fresh installs only, so no migration either way.
- **Tests:**
    - `test_ais_stream.py`
    - online cases in `test_routers_sea.py`, `tests/backend/test_platform_service_access.py`, `test_settings_secrets.py` and `test_config_env_file.py`
    - the key, coverage and credit specs
    - `services/app/backend/tests/test_sentinel_app_{launcher,decoders}.py`, where they mention the key
    - `e2e/fixtures/sea-vessels.json`, if only online uses it
- **Docs:** mark ADR 0010 "superseded by 0011". Remove the Open Waters and AISHub sections from `NOTICE` and the README's redistribution warning, and drop the `AIS_API_KEY` line from `scripts/ci/native-smoke.sh`.

### 4. Land: APRS-IS, and a manual repeater update in place of the daily refresh

- **Backend:**
    - `sentinel_land/services/aprs_is.py`
    - `backend/platform/aprs_is_settings.py`
    - the online branches in `module.py`, `router.py`, `services/aprs_store.py` and `services/aprs_receiver.py`
    - `backend/routers/settings.py` (APRS-IS validation)
  - the automatic daily refresh in `services/repeaters.py`: `_fetch_upstream` is no longer called by `get_repeaters`. The list is the bundled JSON until the operator updates it, and an update never expires (`repeaters_manual_ttl_ms`, no stale window). Drop `repeaters_ttl_ms`/`repeaters_stale_ms` from `backend/config.py`
  - **new:** `POST /api/land/repeaters/refresh` runs `_fetch_upstream` once, stores the result through `replace_repeaters` and returns the station count and fetch time. It needs a rule in `guard-policy.json`, regenerated guard artifacts, and `service_access.py` if needed. If the fetch fails, the stored list is kept and an error message is returned
- **Frontend:**
  - **new:** a `LandRepeatersUpdateControl` card in Settings › LAND, placed beside the repeater JSON editor. It shows the list's source (bundled or updated) and date, and has an **UPDATE NOW** button with a busy state and a result or error message in a live region. It needs internet only while running, and refreshes the Land repeater layer when done (`sentinel:config-uploaded` or the store reload)
    - `settings/LandAprsIsServerControl.vue`, `LandAprsCallsignControl.vue`, `LandAprsRangeControl.vue`, `LandAprsRangeOriginControl.vue` and `LandRefreshIntervalControl.vue`
    - `constants/aprsIs.ts` and `composables/useAprsRangeOriginChoices.ts`
    - the online branch of `LandSourceNotice.vue`, `composables/aprsSource.ts`, `stores/land.ts` and `settings.ts`
    - APRS-IS links in `frontend/vue/src/components/shared/settings/SettingInfoLink.vue`
    - `platform/web/map-kit/src/composables/useLocationChoices.ts`, if only APRS range origin uses it
- **Settings:** `land.aprsIsServer`, `aprsCallsign`, `aprsRangeKm`, `aprsRangeOrigin`, `refreshIntervalSec`.
- **Tests:**
    - `test_aprs_is.py` and `tests/backend/test_aprs_is_settings.py`
    - the control specs and `constants/aprsIs.spec.ts`
    - online cases in `test_routers_aprs.py`, `land_test_helpers.py`, `test_receiver_startup_no_hang.py`, `test_modules_lifecycle.py`, `test_repeaters_service.py` and `test_routers_land_repeaters.py`
    - `e2e/land.spec.ts` and `e2e/settings.spec.ts`
- `decoder/aprs/entrypoint.py`: check that it has no APRS-IS reference left.
- **Split:** 4a removes APRS-IS and the daily refresh. 4b adds the manual update (route and card). 4b is the only new feature in the plan, so at its push the owner is asked whether to write tests for it (route, control, accessibility).

### 5. Space: Celestrak auto-fetch

- **Backend:**
    - the 6-hour online refresh and `tle_ttl_ms` in `sentinel_space/services/tle.py` (keep the manual upload and URL fetch with `tle_manual_ttl_ms`)
    - `_single_satellite_url` (a Celestrak `GROUP` rewrite)
    - the online branches in `router.py` and `models.py` (`source == "online"`)
    - Space URL resolution in `backend/utils.py`
    - `backend/config.py`
- **Frontend:**
    - `settings/SpaceTleOnlineControl.vue`, replaced by `SpaceTleUrlControl.vue`: picking a category still fills in its CelesTrak URL (`settings/tleCategories.ts`), shown in either mode beside the file upload
    - the Space online URL in `platform/web/shell-api/src/utils/domainKeys.ts`
    - `platform/web/shell-api/src/settings/OnlineSourceControl.vue`, if Space was its last user
- **Settings:** `space.onlineUrl`, `onlineUrls`. **New:** `space.tleSourceUrls`, the category URLs the operator changed.
- **Tests:** `test_services_tle_fetch.py` (keep the manual and URL cases), online cases in `test_routers_space.py`, the `SpaceTleOnlineControl` spec, and `e2e/space.spec.ts`.
- `backend/scripts/fetch_amateur_radio_data.py` (SatNOGS) is a developer script for the bundled data, so it stays.

### 6. Shared mode machinery

- **Backend:**
    - `_effective_mode`, `resolve_effective_mode`, `effective_mode_of` and `resolve_domain_urls`/`domain_urls_of` in `backend/utils.py` (simplified to off-grid URLs or removed)
    - the mode handling in `backend/services/app_config.py`, `backend/database.py` (legacy-auto conversion) and `backend/routers/settings.py`
    - the connectivity gating in `backend/routers/offline_map.py` (downloads stay)
- **Shell API (`platform/web/shell-api/src/`):**
    - `composables/useConnectivity.ts`
    - `utils/sourceMode.ts`
    - `settings/SourceOverrideControl.vue` and `settings/settingsSourceModes.ts`
    - online-mode fields in `stores/app.ts` (`isOnline`) and `types/settings.ts`
    - the online case of `overlays/NoUrlOverlay.vue` (or fold it into `@sentinel/ui` `NoDataOverlay`)
    - `utils/domainKeys.ts`
- **Map kit:**
    - `utils/mapStyle.ts` (only offline styles)
    - `composables/useSectionMapStyle.ts` (no connectivity restyle and no `onConnectivityWithoutRestyle`)
    - the `*-online.json` styles and the unreachable-network handling only the online style needed
- **SPA:**
    - `components/shared/settings/ConnectivityToggle.vue`
    - the mode wiring in `SettingsPanel.vue`, `appSettings.ts`, `shell/applySettings.ts` and `main.ts`
    - `offline-maps/OffGridDownloadNotice.vue`, reworded for "needs internet while downloading" or removed
    - `utils/removedStorageKeys` entries for any localStorage keys the mode used
- **Sections:** `sourceOverride` wiring in each `settings.ts` and view (`SpaceView.vue`, `SpaceHoverPreviewControl.vue`, Air, Sea, Land).
- **@sentinel/ui:** check whether `BaseSegmentedSetting` and `BasePillToggle` still have users.
- **Tests:**
    - `e2e/connectivity.spec.ts`
    - `tests/backend/test_utils_effective_mode.py` and `test_utils_resolve_domain_urls.py`
    - the specs of every removed component
    - online cases in `e2e/settings.spec.ts`, `scaffolding.spec.ts`, `json-editor.spec.ts`, `offline-maps.spec.ts`, `support/seedStore.ts` and `support/mockApi.ts`
- This is the largest session. If it runs over budget, split it into 6a (backend and shell API) and 6b (SPA, map kit, sections and e2e).

### 7. Config defaults and goldens

- Remove every removed key from `backend/default_config.json`, the settings registry (`platform/web/shell-api/src/shell/settingsRegistry.ts`), the DB seed and `_comment`.
- Regenerate `tests/backend/parity/golden/{settings_seeded_defaults,config_document_export,openapi_schema,route_inventory,db_schema}.json` and fix `test_settings_config_shape.py`.
- Regenerate the guard policy artifacts (`backend.scripts.guard_policy_artifacts`) for the removed routes, and update `tests/backend/test_service_access_routes.py`.
- No data migration (fresh installs only). Remove the earlier migration code that only renamed or converted online settings (`test_database_config_migrations.py` cases).

### 8. Outbound HTTP lockdown

- Rewrite the docstring of `backend/platform/outbound_http.py`: the operator's TLE source URL only. The SSRF checks stay.
- Check that every remaining `httpx` client in runtime code targets one of:
    - core or sdr-manager-local (internal)
    - a remote Sentinel or SDR Manager
    - the Air off-grid URL
  - ukrepeater.net, only from the manual **UPDATE NOW** route
    - the TLE URL
    - Protomaps or Mapterhorn during an offline-map download
- Add a guard test (pytest) that scans runtime code (not tests, scripts or docs) for known third-party feed hosts: adsb.lol, adsb.fi, airplanes.live, openwaters.io, aprs2.net/aprs-is, celestrak.org and openfreemap. It fails if one appears. celestrak.org is allowed only in Space's `settings/tleCategories.ts`, the built-in URLs behind **UPDATE TLE**. ukrepeater.net is allowed only in `sentinel_land/services/repeaters.py` and `backend/config.py`, for the manual update.

### 9. Dead code and test sweep

- Run `knip` (web packages and the SPA) and `vulture` (backend) and remove anything now unused: helpers, types, constants, icons, CSS and i18n strings.
- Delete the stale committed `coverage/` HTML under `services/sections/*/frontend/` if it is tracked.
- Remove the orphaned e2e fixtures and the `mockApi` routes.
- Check that the `.env` and config variables in `backend/config.py` are all still read.
- Run every gate: ruff, import-linter, pytest, the web-packages coverage, SPA coverage, e2e and the doc-link check.

### 10. Docs and smoke

- Update `README.md`, `docs/getting-started/full-sentinel.md`, `docs/configuration.md`, `docs/upgrading.md`, `docs/architecture/{overview,data-flows,storage,bus-and-security}.md`, `docs/reference/api-access-matrix.md` (generated), `platform/web/shell-api/README.md`, `CLAUDE.md` (Domains, Sea, Connectivity, internal credentials) and `NOTICE`.
- Mark ADR 0011 done with its PR numbers.
- Rebuild and commit `frontend/spa-dist/`.
- Run native-smoke on Linux and macOS.
