# CLAUDE.md

`sentinel` runs all five Sentinel sections as one app. It holds no section code: it mounts the section repos at
`sections/<id>/` and the shared platform, `sentinel-platform`, at `sentinel/`, all as git submodules.

**Status: complete.** The split from Sentinel is finished. The plan and the handoff are in the platform repo: `docs/split/PLAN.md` and
`docs/split/HANDOFF.md`, newest on its `main`. To move to a newer platform, follow its `docs/new-app.md`: the sections first, then this.

## Rules
- `~/code/Sentinel` is the original app and is **read-only**.
- Never edit files in `sentinel/` or `sections/`: change them in their own repos, then move the pin here.
- Initialise only the top-level submodules, never `--recursive`. Each section has a platform submodule of its own, which must
  stay empty: this app uses one copy, `sentinel/`.
- A section and this app should be on the same platform version. Move the pins together.
- The goldens in `app_tests/parity/golden/` are Sentinel's. Change one only for an intended difference, and add it to the list below.
- `spa-dist/` is committed, because an install serves it: run `npm run build` and commit the result after every pin move.
- Feature branches, Conventional Commits, PRs. No tests until the owner confirms at push time.

## Differences from Sentinel's goldens
- `openapi_schema.json`, in three descriptions: `/api/app/sections` names the radio hub, `/api/comms/aprs/stations` describes
  `receiverError`, and `/api/comms/repeaters/file` gives the repeater list's new path.
- `openapi_schema.json` and `route_inventory.json`: `/api/comms/mesh/sending/contacts` adds a MeshCore contact by its public key,
  and the function behind `/api/comms/mesh/sending/announcement` is called `send_advert`.
- `openapi_schema.json` and `route_inventory.json`: `/api/comms/mesh/sending/contacts` also names a contact (`PUT`), and with a key
  after it reads (`GET`) or deletes (`DELETE`) one. `/api/comms/mesh/sending` has `contactNames`, the operator's names for people.
- `openapi_schema.json`: a message in `/api/comms/mesh/messages` has `passedOn`, whether a repeater was heard passing it on.

## Where things are
| Path | What |
|---|---|
| `sentinel-app.json` | The app's id and former id, title, ports (8160 to 8169), components and decoders |
| `sections/<id>/` | Air, Space, Sea, Comms (with MeshCore, in `sections/comms/meshcore/`) and SDR |
| `app_tests/` | What only the composed backend can show: goldens, route and start-up order, Sea and Comms on one bus. Also the install smoke script and its CI deployments |
| `shell_tests/` | The shell's unit specs that need the real sections. `@/` is the shell's source, in the submodule |
| `e2e/` | Browser specs that need several sections, against `spa-dist/` with a stubbed API (`e2e/support/sentinelApp.ts`). Each section's own are in its repo |
| `e2e-fullstack/` | Specs against an installed Sentinel. They write to its database, so use a throwaway install |
| `scripts/ci/native-smoke.sh` | Installs Sentinel on a throwaway Linux machine, for CI's `native-smoke` jobs |
| `conftest.py` | Loads the platform's fixtures, and keeps tests away from the SDR data files |
| `scripts/api_access_matrix.py` | Writes `docs/reference/api-access-matrix.md`, who may call each route |
| `spa-dist/` | The built web app |
| `pyproject.toml`, `uv.lock`, `package.json`, `package-lock.json` | One venv and one npm workspace for everything, at the platform's tested versions |
| `docs/getting-started.md` | The guide the app shows at `/getting-started/`. Links must be full `https://` addresses |

The sections' own tests are not run here: pytest would load each section's root `conftest.py`, which looks for its own platform.

## Commands
```bash
git submodule update --init
uv sync
uv run sentinel dev                  # http://127.0.0.1:8160, data in .dev-data/
uv run pytest                        # needs spa-dist/, for the route golden
uv run ruff check . && uv run ruff format --check .
PYTHONPATH=sentinel uv run python scripts/api_access_matrix.py --check

npm ci                               # Node 24 or 25
npm run dev                          # hot reload on :5173; needs `sentinel dev` running
npm run build                        # writes spa-dist/
npm run lint && npm run typecheck && npm test
npm run test:e2e                     # tests spa-dist/, so build first
gh workflow run ci.yml --ref <branch>  # adds the native install smoke, which PRs skip
```

`e2e/support/demoSdr.ts` and `sdrPlayback.ts` are copies of the SDR repo's: those import its own platform submodule, which is empty here.

## Moving a pin
Check out the new commit in the submodule. Then:

1. **Python:** for the platform, refresh `constraint-dependencies` in `pyproject.toml` (its comment gives the command) and match
   the `decoders` group. Run `uv lock`. A section's own dependencies are not in that list, so check that `uv.lock` has the
   versions in the section's lock.
2. **npm:** copy any change to the platform's `overrides` into `package.json`, then run `npm install`. On a Mac it drops
   `@emnapi/core` and `@emnapi/runtime` from `package-lock.json`, which Linux needs: copy both back from
   `sentinel/package-lock.json`.
3. Run `npm run build`, rewrite the access matrix, and run every check above.
