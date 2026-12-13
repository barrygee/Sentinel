# 0009. Run Sentinel natively: one main process, no Docker

Date: 2026-12-06
Status: accepted, done (2026-12-13). The native setup passes in CI on Linux and macOS (`native-smoke`, `native-smoke-macos`); v0.1.0 was the last release that ran in Docker. Docker, NATS, Caddy, Redis and the separate section services have been removed; `sentinel import-docker` brings an old Docker install's data across.

Partly supersedes [ADR 0006](0006-section-containers.md) (separate services as the only deployment, Docker required), the container parts of [ADR 0007](0007-sdr-manager.md), and the network model of [ADR 0008](0008-request-guard.md).

## Context

Sentinel runs only under Docker. A full install is about 13 containers: core, five sections, the radio hub, docs, both SDR Managers and the decoders. NATS, Redis and Caddy run alongside them. The owner wants Sentinel to install and run simply, on Linux (Raspberry Pi OS, Debian, Ubuntu) and on macOS, with no dependency on Docker.

Docker isn't required by any one feature. It is required by how Sentinel is packaged and secured:

- **Each service is its own process.** That is why there is a message broker (NATS), shared guard state (Redis) and a gateway (Caddy) in front.
- **The request guard tells callers apart by Docker network address.** The gateway has a pinned address, and `internal` means "on Sentinel's compose subnet". On one host without containers, every local caller is `127.0.0.1`.
- **Isolation comes from containers.** Each service mounts only its own credentials folder and runs without privileges.
- **Decoders are built from pinned sources** inside their Dockerfiles, and the pins live nowhere else.

The cost is real. A Python service measured 138–140 MiB idle in a November 2026 check, so nine of them take about 1.2 GiB, against about 104 MiB for the same code in one interpreter. And ADR 0006's promise that a section could be upgraded on its own was never delivered: every service shares one image and one lock file.

The owner asked whether separate services are safer when something crashes. For this code, mostly not:

- A Python handler that raises fails one request. The process carries on.
- What does crash is the C code: dsd-fme, direwolf and readsb in the decoders, and `rtl_tcp` under SDR Manager. Those stay separate processes.

## Decision

- **One main process.** It holds core, every section (Air, Space, Sea, Land, SDR), the radio hub, docs and sdr-manager-remote, all on one ASGI app. A new composer package, `sentinel_app`, builds it. It grows out of the test suite's `tests/in_process_app.py`, which already composes all of them.
  - Core still never imports a section. Only `sentinel_app` imports every section, and import-linter keeps `backend` and the sections from importing it.
  - `SENTINEL_COMPONENTS` can leave parts out. SDR Manager-only mode runs core and docs only.
- **The parts that crash stay separate processes:** each decoder, and SDR Manager on this machine (`sentinel-sdr-manager-local`, which keeps streaming while the main process is down).
- **systemd on Linux and launchd on macOS supervise every process** and restart any that dies.
- **No NATS, no Redis, no Caddy.**
  - The bus already delivers in process and forwards only when `NATS_URL` is set.
  - Guard state stays in memory, which is right with one process.
  - The main process takes over the gateway's jobs (next item).
- **The main process serves its own listeners.** They are separate uvicorn servers on one app, and one of them runs the lifespan:
  - `:8080` HTTP and `:8444` HTTPS for browsers. `/internal/*` gets a 404 on both, as it does at Caddy's `:8080` today.
  - `127.0.0.1:8081` for local services. It serves only `/internal/*`, `/api/settings*` and `/health`, and replaces Caddy's `:8443` service entrypoint.

  A small ASGI layer in core, the front door, does the rest of what Caddy did:
  - the path rules for each listener;
  - the request body limits;
  - compression of static files;
  - a streaming reverse proxy to SDR Manager under `/api/sdr-manager/local/`. It overwrites `X-Forwarded-For`, so SDR Manager trusts loopback as its one proxy.
- **The request guard works by loopback and credentials, not a Docker subnet.**
  - With no proxy in front, uvicorn sees the real client (every server keeps proxy headers off).
  - A browser on the LAN is `page`/`browser`.
  - Decoders and SDR Manager connect from loopback and present their own credentials, as they do today.
  - A browser on the same machine also counts as `internal`, as the host's browser does under Docker today. The loopback-only service listener is what keeps `/internal/*` away from browsers.
  - The combined app gets its own guard profile, `sentinel`.
- **Internal sockets bind to loopback.** The radio hub's PCM and voice-audio sockets, the ADS-B decoder's JSON feed and the service listener are not reachable from the LAN.
- **Credentials are files under the data folder, readable only by Sentinel's user.** They are:
  - a deployment CA;
  - the HTTPS certificate;
  - SDR Manager's certificate and token;
  - a token per decoder;
  - the accepted-callers lists.

  There are no NATS users and no Redis ACL. On Linux everything runs as one system user, `sentinel`. On macOS it runs as the user who installed it.
- **Install from a checkout.** `./install.sh` does the following, then hands over to a `sentinel` command (`start`, `stop`, `status`, `logs`, `doctor`, `update`, and more):
  - installs uv and a Python 3.12 kept inside the checkout;
  - syncs the backend;
  - builds the decoders the operator picks, from one pins file;
  - on Linux, sets up the user, folders, udev rule and DVB blacklist;
  - writes the service units.

  The committed SPA bundle means no Node is needed to install.
- **File locations**
  - Linux: configuration in `/etc/sentinel/sentinel.env`, data in `/var/lib/sentinel/`, logs in journald.
  - macOS: configuration and data in `~/Library/Application Support/Sentinel/`, logs in `~/Library/Logs/Sentinel/`.
- **Development** is `sentinel dev`: the main process with live reload on `:8080`, beside Vite as today.
- **Running the radio hub on a second machine is dropped** (`compose.radio-host.yaml`). Dongles on another machine still work through SDR Manager there, streaming `rtl_tcp` over the LAN.
- **Existing Docker installs move with `sentinel import-docker`.** It copies the volumes into the native data folder:
  - the databases, merging each section's database back into one, because the stale copies left in `sentinel.db` must not win;
  - recordings, the settings file, SDR Manager's database;
  - the deployment CA, so remote Sentinels that pinned it keep trusting this machine.
- **Docker is removed last.** That happens once the native setup passes the full-stack checks in CI, and after a final release that still includes Docker and ships `import-docker`. Then the following go:
  - the compose files, Dockerfiles, bake file and Caddy config;
  - the Docker CI jobs;
  - the NATS and Redis code paths;
  - each section's standalone service entry point.

## Consequences

- **Installing is one script and one command, with no container runtime.** The main process needs about 200 MB instead of about 1.2 GB across nine containers.
- **One crash in the main process takes down every section until it restarts.** Restart takes seconds. SDR Manager and the decoders keep running, and decoders register again on their own.
- **One event loop now carries every section.** Blocking work has to stay off it. A loop-lag monitor reports stalls, and `doctor` shows them.
- **One rate-limit budget per client now covers all sections.** Before, each service had its own. The `sentinel` profile is sized for that.
- **All data is in one SQLite file again** (`sentinel.db`). Each section still owns and creates its own tables.
- **Isolation is now done by the operating system.** That means one service user, file permissions on the credentials, and systemd hardening, with decoders limited to localhost. Every process runs as the same user, so a compromised decoder could read the other credentials files. Under Docker it couldn't.
- **Separate services, NATS subject permissions and the hub on a second machine are gone.** Bringing them back would mean a new decision.
- **The pins for decoder sources move from the Dockerfiles to one pins file.** Some decoders may not build on macOS. `doctor` reports any that can't run there.
- **Two ways of running Sentinel exist only during the move.** Native is added beside Docker first and proven in CI. After that, Docker is removed.
