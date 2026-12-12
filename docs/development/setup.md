# Set up for development

From a fresh clone to editing with live reload. Branches and commits: [Contributing](../../CONTRIBUTING.md).

## You need

- [nvm](https://github.com/nvm-sh/nvm) with Node 24 or 25 and npm 11 (`.nvmrc` says 24)
- [uv](https://docs.astral.sh/uv/) (it manages Python 3.12+)
- Git
- Only for Docker: Docker with Docker Compose

## First time

```bash
git clone https://github.com/barrygee/Sentinel.git && cd Sentinel
nvm use && npm ci                 # every frontend package, plus the pre-commit hook
uv sync --project backend         # backend packages, for tests, lint, your editor and `sentinel dev`
```

The wrong Node or npm fails with `EBADENGINE` on purpose.

After that, a `git pull` or merge that changes `package-lock.json` runs `npm ci` for you, and one that changes `backend/uv.lock` runs `uv sync --project backend` (the `.husky/post-merge` hook). If either fails, the hook prints the command to run yourself.

## The dev loop

- **Backend:** `uv run --project backend sentinel dev` runs the main app on **http://127.0.0.1:8080**, every section in one process, and restarts it a second or two after you save a `.py` under `backend/` or `services/`. It keeps its data in `.dev-data/` in the checkout (git-ignored), with its own `sentinel.env` there, so it never touches an installed Sentinel. Add `--with-local-sdrs` to run SDR Manager for your dongles beside it (not reloaded), `--port` for another port, `--data-directory` for another data folder. The reloader is `backend.platform.dev_reload`'s: uvicorn's own never notices its worker dying and keeps the port open with nothing answering, so this one exits instead.
- **Frontend:** `cd frontend/vue && npm run dev`, then open **http://localhost:5173**. Hot reload; API and WebSockets pass through to :8080.
- **What :8080 serves** is the committed `frontend/spa-dist/`. Rebuild with `cd frontend/vue && npm run build` and reload; commit it. The in-app guide is not in it: it is read from `docs/getting-started/` in the checkout on each load, so an edited guide shows on reload with no rebuild.
- **Run less:** put `SENTINEL_COMPONENTS=space,docs` in `.dev-data/sentinel.env` to run core and only those parts ([Configuration](../configuration.md)).
- **Decoders** aren't started by `sentinel dev`. Install them with `./install.sh` and run one in the foreground with `uv run --project backend sentinel run decoder <kind>`.

## The dev loop in Docker

To work on the Docker setup itself. Open `.env` (create it if there is none) and add this line, for live reload:

```bash
COMPOSE_FILE=docker-compose.yml:compose.dev.yaml
```

Edit by hand rather than appending with `echo … >> .env`: if the file doesn't end in a newline, the line is glued onto the last one, and if `.env` already has a `COMPOSE_FILE` line, a second one silently wins. Keep one `COMPOSE_FILE` line. Then `docker compose up --build -d`.

- `compose.dev.yaml` mounts the checkout's code read-only into the containers and runs `python -m backend.platform.dev_reload` (plain `uvicorn` arguments, with `--reload`). Save a `.py` and that service restarts in a second or two (`docker compose logs -f <service>`). `docker-compose.yml` on its own is the deployment: no code mounts, no reload, so without the `COMPOSE_FILE` line a backend edit needs `docker compose up --build -d`. Never deploy with the overlay.
- **`docker-compose.override.yml`:** once `COMPOSE_FILE` is set, Compose stops reading the override file by itself. If you have one, list it last: `COMPOSE_FILE=docker-compose.yml:compose.dev.yaml:docker-compose.override.yml`. Only list it if it exists, or Compose refuses to start.
- **SDR Manager only:** the overlay only fits on top of `docker-compose.yml`; layered on `compose.sdr-manager-local-only.yaml` Compose refuses to start (it adds services that file doesn't have). There, a code edit needs `docker compose up -d --build sdr-manager-local`.
- **Rebuild images** only when dependencies change (`pyproject.toml`, `package.json`).

```bash
docker compose up -d gateway sea           # core and one section
docker compose up -d gateway sdr radio     # SDR needs the hub
docker compose stop sea                    # see how the rest behave without it
```

## Two rules that save time

- **Install from the root** (`npm ci`); add an app dependency with `npm install <package> -w frontend/vue`. The root `package.json` is tooling, not the app.
- **Run `uv` from the root with `--project backend`.** `Missing required plugins: pytest-asyncio` means pytest is outside the backend venv: fix the command.

Turn on format-on-save (Prettier for TS/Vue, ruff for Python).
