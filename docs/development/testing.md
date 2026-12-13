# Testing

CI runs everything here on each pull request and push to `main`; all of it must pass. Run from the repo root unless the line starts with `cd`.

## Backend

```bash
uv run --project backend ruff check backend services/sections services/radio
uv run --project backend ruff format --check backend services/sections services/radio
PYTHONPATH=. uv run --project backend lint-imports --config backend/pyproject.toml
uv run --project backend pytest
uv run --project backend pytest tests/backend/test_routers_air.py::test_name
uv run --project backend pytest services/sections/air --cov=sentinel_air --cov-report=term-missing
```

- Tests need nothing running: one all-in-one app (`tests/in_process_app.py`), an in-memory database, and your `.env` ignored.
- Format one file with `--config backend/pyproject.toml`, or it uses a different line length.
- Coverage is measured on request, not gated. `.coveragerc` sets `concurrency = greenlet,thread`; without it, route bodies run through the TestClient show as uncovered.
- mypy is informational, not a gate.
- The [request guard](../security-guard.md) is off in the suite (`GUARD_ENABLED=false` in the root `conftest.py`): TestClient's client isn't an IP. Its own tests switch it on for the app they build.
- `uv run --project backend python -m backend.scripts.guard_policy_artifacts --check` (CI runs it): every route of every service has a rule in the guard policy, and the policy schema and [access matrix](../reference/api-access-matrix.md) are current. Without `--check` it regenerates them.

## Frontend

```bash
cd frontend/vue && npm run lint && npm run typecheck && npm run test:coverage
npm run web-packages -- lint          # also: typecheck, test:coverage (every package)
npm run lint && npm run typecheck && npm run check:doc-links   # root tooling
```

- **100% coverage** everywhere, or CI fails. The one exception is docs: the getting-started guide (`frontend/vue/src/guide/`) is excluded from coverage and needs no tests. Cover edge cases, give every component a `jest-axe` test, and check each test fails when the code is wrong.
- Truly unreachable branch: `/* v8 ignore start */ … /* v8 ignore stop */` with a reason (the `next` form doesn't work here).

## Browser tests

| Suite | Where | Run |
|---|---|---|
| App e2e + axe | `frontend/vue/e2e/` | `cd frontend/vue && npm run build && npm run test:e2e` |
| Full-stack smoke | `tests/e2e/` against a running Sentinel | `npm run test:e2e:fullstack` (`SENTINEL_E2E_BASE_URL`, default `http://localhost:8080`) |
| Native smoke | `tests/e2e/` against `./install.sh` | see below |

- **Vitest passing isn't enough.** UI restructuring breaks e2e while unit tests pass. Run it before pushing UI changes.
- e2e tests the **built** `frontend/spa-dist/`: build first.
- The smoke suite writes to Sentinel's database: run it against a throwaway install, never your own. CI runs it in several legs (all sections, only SDR, all but SDR, and SDR Manager with simulated dongles).
- **Native smoke** (the `native-smoke` CI job, [ADR 0009](../adr/0009-native-runtime.md)) runs the same specs against a native install: `scripts/ci/native-smoke.sh` starts an Ubuntu container with systemd, runs `./install.sh` in it, sets each leg's `SENTINEL_COMPONENTS`/`SENTINEL_MODE` in `sentinel.env` and waits for the main app. To run it on a Mac, with Docker Desktop (the script's only use of Docker: a throwaway Linux machine):

  ```bash
  export NATIVE_SMOKE_NETWORK=publish NATIVE_SMOKE_WEB_PORT=18080
  scripts/ci/native-smoke.sh up && scripts/ci/native-smoke.sh install
  scripts/ci/native-smoke.sh configure && scripts/ci/native-smoke.sh wait && scripts/ci/native-smoke.sh check
  SENTINEL_E2E_BASE_URL=http://localhost:18080 npm run test:e2e:fullstack
  scripts/ci/native-smoke.sh down
  ```

  Through published ports the browser is a LAN caller, so `health endpoint returns status ok` gets a 404 there: the guard serves `/health` to loopback and the operator only. In CI the container shares the runner's network and it passes.
- **Native smoke on macOS** (the `native-smoke-macos` CI job) runs the same legs on an Apple Silicon runner with `NATIVE_SMOKE_TARGET=host`: `./install.sh` installs straight onto the runner, under launchd. That installs Sentinel into your account for real, so run it only on a throwaway Mac.

## Traps

- **Strict mode:** a locator matching two elements fails. Use `.first()` for "at least one".
- **Stale preview server:** `lsof -ti :4173 | xargs kill`, rebuild, rerun.
- **No Playwright browser:** `PLAYWRIGHT_CHANNEL=chrome`.
- **Wrong Node:** `nvm use` in each terminal.
- **Full-stack specs get 404 from the API:** their `request` fixture must send `Sec-Fetch-Site: same-origin`, as the SPA's fetches do (`playwright.fullstack.config.ts` sets it). Otherwise the request guard sees a script.
- **CI `504` downloading go-pmtiles:** GitHub, not you. `gh run rerun <run-id> --failed`.
