# Set up for development

From a fresh clone to editing with live reload. Branches and commits: [Contributing](../../CONTRIBUTING.md).

## You need

- [nvm](https://github.com/nvm-sh/nvm) with Node 24 or 25 and npm 11 (`.nvmrc` says 24)
- [uv](https://docs.astral.sh/uv/) (it manages Python 3.12+)
- Git

## First time

```bash
git clone https://github.com/barrygee/Sentinel.git && cd Sentinel
nvm use && npm ci                 # every frontend package, plus the pre-commit hook
uv sync --project backend --group decoders   # backend packages, for tests, lint, your editor and `sentinel dev`
```

The wrong Node or npm fails with `EBADENGINE` on purpose.

After that, a `git pull` or merge that changes `package-lock.json` runs `npm ci` for you, and one that changes `backend/uv.lock` runs `uv sync --project backend --group decoders` (the `.husky/post-merge` hook). The hooks exist only after `npm ci`; in a checkout without it, an installed Sentinel for example, update with `sentinel update`, not `git pull`. A sync without `--group decoders` removes a package the AIS decoder needs. If either fails, the hook prints the command to run yourself.

## The dev loop

- **Backend:** `uv run --project backend sentinel dev` runs the main app on **http://127.0.0.1:8080**, every section in one process, and restarts it a second or two after you save a `.py` under `backend/` or `services/`. It keeps its data in `.dev-data/` in the checkout (git-ignored), with its own `sentinel.env` there, so it never touches an installed Sentinel. Add `--with-local-sdrs` to run SDR Manager for your dongles beside it (not reloaded), `--port` for another port, `--data-directory` for another data folder. The reloader is `backend.platform.dev_reload`'s: uvicorn's own never notices its worker dying and keeps the port open with nothing answering, so this one exits instead.
- **Frontend:** `cd frontend/vue && npm run dev`, then open **http://localhost:5173**. Hot reload; API and WebSockets pass through to :8080.
- **What :8080 serves** is the committed `frontend/spa-dist/`. Rebuild with `cd frontend/vue && npm run build` and reload; commit it. The in-app guide is not in it: it is read from `docs/getting-started/` in the checkout on each load, so an edited guide shows on reload with no rebuild.
- **Run less:** put `SENTINEL_COMPONENTS=space,docs` in `.dev-data/sentinel.env` to run core and only those parts ([Configuration](../configuration.md)).
- **Decoders** aren't started by `sentinel dev`. Install them with `./install.sh` and run one in the foreground with `uv run --project backend sentinel run decoder <kind>`.

## Two rules that save time

- **Install from the root** (`npm ci`); add an app dependency with `npm install <package> -w frontend/vue`. The root `package.json` is tooling, not the app.
- **Run `uv` from the root with `--project backend`.** `Missing required plugins: pytest-asyncio` means pytest is outside the backend venv: fix the command.

Turn on format-on-save (Prettier for TS/Vue, ruff for Python).
