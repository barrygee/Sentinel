# How to…

Recipes for the usual changes. Tests and checks: [Testing](testing.md).

## Add a setting

1. Default in `backend/default_config.json`, under its namespace.
2. Row in the section's `frontend/src/settings.ts` (`registerSettingItems`: `label`, `desc`, `searchTerms`, `control`).
3. Control from `@sentinel/shell-api/settings/` that **stages** until **APPLY CHANGES**.
4. Apply it to state with `registerSettingsHydrator` in `section.ts`.
5. Re-read on `sentinel:config-uploaded` wherever it is read once.
6. Backend: read through the settings client, never `user_settings`.
7. A secret: add it to `SECRET_SETTING_KEYS` (`backend/services/app_config.py`) and give its service access in `service_access.py`.
8. If first-time setup needs it, add a step to the getting-started guide (`docs/getting-started/`).

## Add an API route

Add it to the section's `router.py`. A new prefix also goes in the manifest's `routes` (`module.py`).

## Add a map control

A class extending `SentinelControlBase` in `services/sections/<id>/frontend/src/controls/<feature>/` (or `map-kit` if shared). Give it an accessible name and keyboard use, and make what it shows reachable as text. Bundle any font's glyphs under `frontend/assets/fonts/`.

## Add a bus subject or decoder kind

- Subject: [Event bus](../architecture/bus-and-security.md#event-bus).
- Decoder: [A new decoder kind](../architecture/radios.md#a-new-decoder-kind).

## Add a section

Copy Space and rename. `git grep -n sentinel_space` and `git grep -n section-space` find every place to wire in:

- `services/sections/<id>/backend/` and `frontend/`
- `backend/pyproject.toml` (dependency, path source, import-linter), `backend/Dockerfile` (two `COPY`s)
- `docker-compose.yml` (service, volume, credentials mount; never a code mount: it is the deployment)
- `compose.dev.yaml` (a read-only mount of only its backend folder, and its `python -m backend.platform.dev_reload` command with `--reload`)
- `service_access.py`, `nats_permissions.py`, `conftest.py`, and `services/app/backend/sentinel_app/` (its routers, lifecycle and manifest in `composition.py`, its id in `components.py`)
- `frontend/vue/package.json`, `frontend/vue/src/shell/sections.ts`
- `.github/workflows/ci.yml` (smoke job), and a line in the getting-started guides if setting it up needs a step

Then `uv lock --project backend`, `npm install`, and rebuild the image.

## Ship a frontend change

1. `cd frontend/vue && npm run build`
2. `npm run test:e2e`
3. Commit `frontend/spa-dist/` separately: `build(spa): …`

## Change the getting-started guide

The app shows two guides, one per tab: [`docs/getting-started/full-sentinel.md`](../getting-started/full-sentinel.md) and [`sdr-manager-only.md`](../getting-started/sdr-manager-only.md). The docs service serves them (`GET /api/documentation/guides`); the tab list is `GUIDE_FILES` in `services/docs/backend/sentinel_docs/library.py` plus `frontend/vue/src/guide/guides.ts`.

1. Keep the shape: numbered `##` steps, each ending with **You should see:**, then an **Everyday use** table.
2. `npm run check:doc-links`.
3. No SPA rebuild: the compose `docs` service bind-mounts `docs/getting-started/`, so a reload shows the edit.
