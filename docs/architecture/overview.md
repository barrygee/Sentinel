# How it works

A small **core** plus a part for each **section**, with a Vue app (the **shell**) in the browser. Installed with `./install.sh`, every part runs in **one main process** beside SDR Manager and the decoders ([Installed natively](#installed-natively), [ADR 0009](../adr/0009-native-runtime.md)). In Docker, each section is **its own service**, all from one backend image ([In Docker](#in-docker), [ADR 0006](../adr/0006-section-containers.md)). The code is the same; only how it is put together differs.

## The parts

- **Core** (`app`, `backend/`): settings, alerts, offline maps, the service registry; serves the shell.
- **Sections** (`air`, `space`, `sea`, `land`, `sdr`): each its own package with routers, a lifecycle and a UI remote; in Docker also its own FastAPI service and SQLite database.
- **Radio hub** (`radio`): everything that touches a physical radio.
- **Gateway** (Docker only, Caddy): the only address a browser uses. Natively the main app's own listeners do its job.
- **NATS** (Docker only): low-rate events between services. Natively the events stay in the one process.
- **Decoders**: optional programs (natively) or containers (Docker) that turn radio audio into data.

*Figure: In Docker, the browser reaches the services only through the gateway. Online feeds flow into the services; off grid, your dongles feed the radio hub, which trades audio and decoded events with the decoders.*

```mermaid
flowchart TB
    browser["Browser<br/>shell + remotes"] --> gateway["gateway :8080"]
    gateway --> services
    subgraph services["SERVICES"]
        app["app (core)"]
        sections["air · space · sea · land · sdr"]
        radio["radio hub"]
        nats["nats<br/>events between services"]
    end
    subgraph onlineFeeds["ONLINE"]
        feeds["adsb.lol · AISStream<br/>CelesTrak · ukrepeater.net<br/>Protomaps"]
    end
    onlineFeeds --> services
    subgraph offgridRadios["OFF GRID"]
        dongles["RTL-SDR dongles<br/>rtl_tcp / SDR Manager"]
        decoders["decoders<br/>voice · aprs · ais · adsb"]
    end
    dongles -- "IQ samples" --> radio
    radio <-- "audio out,<br/>events back" --> decoders
    class onlineFeeds online
    class offgridRadios offgrid
```

- The browser reaches only the gateway, over HTTP, SSE and WebSockets.
- Services register with core and read settings over HTTP; events go over NATS.
- Online, sections and core fetch internet feeds. Off grid, data comes from your dongles through the radio hub and decoders.

## Start-up in Docker

1. `service-credentials` runs once: certificates and a login per service.
2. `nats`, then `app`, then the gateway and every section and the hub.
3. Each section waits for core (`waiting for core to answer`), connects to NATS, runs `prepare` (tables, first-boot import) and `start` (background work).
4. It registers its **manifest** (id, address, path prefixes) with core.
5. Core pushes the routes into Caddy, and health-probes the service every 10 seconds.

Three failed probes mark it unavailable: its route answers 503 and the shell greys it out. The registry is in memory; services re-register, so a restarted core relearns them in seconds.

## Routing in Docker

Core keeps the gateway's routes in step through Caddy's admin API (:2019, on the internal `gateway_admin` network that only core and the gateway join): at once on a registration, and every 10 seconds, so a restarted gateway heals itself. Longest prefix wins:

| Path | Goes to |
|---|---|
| `/api/air/messages…` | core (alerts) |
| `/api/air/…`, `/api/sdr/adsb/…` | air |
| `/api/sdr/radios`, `/connect`, `/decode/…`, `/aprs/…`, `/ais/…`, `/decoders`, `/ws/sdr/…` | radio |
| `/api/sdr-manager/remote/…` | sdr-manager-remote |
| `/api/sdr-manager/local/…` | sdr-manager-local |
| `/api/sdr/…` | sdr |
| `/api/<id>/…`, `/remotes/<id>/…` | that section |
| anything else | core |

- `/internal/…` always gets a 404 from the gateway.
- Caddy streams SSE and WebSockets as is: don't add buffering.
- :8443 is a TLS entrypoint straight to core, for this machine's SDR Manager, which runs outside Sentinel's Docker network.

## Installed natively

`install.sh` builds the decoders and writes a systemd unit (Linux) or launchd agent (macOS) for each process; every unit runs `backend/.venv/bin/sentinel run <process>` from the checkout.

| Process | What it is |
|---|---|
| `app` | `sentinel_app.asgi`: core plus every component `SENTINEL_MODE` and `SENTINEL_COMPONENTS` allow (`sentinel_app/components.py`), built by `sentinel_app/composition.py`, in one event loop |
| `sdr-manager-local` | `sentinel_sdr_manager_local.native`: this computer's dongles, separate so they keep streaming while the app restarts |
| `decoder <kind>` | One per decoder switched on (`sentinel_app/decoders.py`) |

- **No gateway, no NATS, no Redis.** The app serves three listeners (`sentinel_app/listeners.py`): :8080 and :8444 for browsers, and a service listener on 127.0.0.1:8081 for `/internal/*`, `/api/settings*` and `/health`. A `FrontDoor` on each (`backend/core/front_door.py`) applies Caddy's per-listener rules, so both runtimes behave alike. Bus events are handled in-process; request-guard bans are kept in memory.
- **Start-up.** The launcher (`sentinel_app/launcher.py`) reads `sentinel.env`, sets the fixed native values on top (paths in the data folder, no NATS or gateway, the `sentinel` guard profile), then imports `backend`. The app brings its credentials up to date (`backend/scripts/native_credentials.py`), runs every component's `prepare` then `start`, and registers its own parts in process. SDR Manager and the decoders register over the service listener with their own credentials.
- **One database.** Every section's tables are in one `sentinel.db` in the data folder ([Storage](storage.md)).
- **Restarts.** The service manager restarts a process that dies. If the app goes down, SDR Manager and the decoders keep running, and decoders register again when the app answers 404.

## In Docker

- One image (`backend/Dockerfile`) for every Python service; only the `uvicorn` target differs.
- Its stages: build the SPA and docs (Node), fetch `pmtiles` (checksummed), then the Python runtime as an unprivileged user.
- Deployed (`docker-compose.yml`), every service runs its image's code, with no reload. `compose.dev.yaml` mounts the checkout's code read-only with `uvicorn --reload` for development. The built `frontend/spa-dist/` and `docs/` are mounted read-only either way.
- The only checkout folders a container can write: `config/` (core alone: the live settings file) and `backend/data/` (Space and SDR's data files).
- Every service has its own volume ([Storage](storage.md)).

## More

- [Data flows](data-flows.md): each section, online and off grid
- [Radios and decoding](radios.md)
- [Storage and caching](storage.md)
- [Event bus and security](bus-and-security.md)
- [Code map](../development/code-map.md)
