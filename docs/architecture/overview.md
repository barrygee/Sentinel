# How it works

A small **core** plus a part for each **section**, with a Vue app (the **shell**) in the browser. Installed with `./install.sh`, every part runs in **one main process** beside SDR Manager and the decoders, each supervised by systemd (Linux) or launchd (macOS) ([ADR 0009](../adr/0009-native-runtime.md)).

## The parts

- **Core** (`backend/`): settings, alerts, offline maps, the service registry; serves the shell.
- **Sections** (`air`, `space`, `sea`, `land`, `sdr`): each its own package with routers, a lifecycle and a UI remote, all loaded into the main process.
- **Radio hub** (`radio`): everything that touches a physical radio.
- **SDR Manager** (`sdr-manager-local`): this computer's dongles, in its own process so they keep streaming while the main app restarts. `sdr-manager-remote`, which manages SDR hosts on other computers, runs inside the main process.
- **Decoders**: optional programs that turn radio audio into data, one process each.

*Figure: The browser reaches the main app's listeners. Online feeds flow into the sections; off grid, your dongles feed the radio hub, which trades audio and decoded events with the decoders.*

```mermaid
flowchart TB
    browser["Browser<br/>shell + remotes"] --> app
    subgraph app["MAIN APP (one process) :8080 / :8444"]
        core["core"]
        sections["air · space · sea · land · sdr"]
        radio["radio hub"]
    end
    subgraph onlineFeeds["ONLINE"]
        feeds["adsb.lol · Open Waters<br/>CelesTrak · ukrepeater.net<br/>Protomaps"]
    end
    onlineFeeds --> app
    subgraph offgridRadios["OFF GRID"]
        dongles["RTL-SDR dongles<br/>rtl_tcp / SDR Manager"]
        decoders["decoders<br/>voice · aprs · ais · adsb"]
    end
    dongles -- "IQ samples" --> radio
    radio <-- "audio out,<br/>events back" --> decoders
    class onlineFeeds online
    class offgridRadios offgrid
```

- The browser reaches only the main app, over HTTP, SSE and WebSockets.
- Sections talk to each other over the in-process event bus ([Event bus and security](bus-and-security.md)), never by importing each other.
- Online, sections and core fetch internet feeds. Off grid, data comes from your dongles through the radio hub and decoders.

## Processes

`install.sh` builds the decoders and writes a systemd unit (Linux) or launchd agent (macOS) for each process; every unit runs `backend/.venv/bin/sentinel run <process>` from the checkout.

| Process | What it is |
|---|---|
| `app` | `sentinel_app.asgi`: core plus every component `SENTINEL_MODE` and `SENTINEL_COMPONENTS` allow (`sentinel_app/components.py`), built by `sentinel_app/composition.py`, in one event loop |
| `sdr-manager-local` | `sentinel_sdr_manager_local.native`: this computer's dongles |
| `decoder <kind>` | One per decoder switched on (`sentinel_app/decoders.py`) |

## Start-up

1. The launcher (`sentinel_app/launcher.py`) reads `sentinel.env`, sets the fixed values on top (paths in the data folder, loopback-only guard networks, the `sentinel` guard profile), then imports `backend`.
2. The app brings its credentials up to date (`backend/scripts/native_credentials.py`).
3. It runs every component's `prepare` (tables, first-boot data) then `start` (background work), and registers each part's **manifest** (id, path prefixes) in process.
4. SDR Manager and the decoders register over the service listener with their own credentials. Core health-probes them every 10 seconds.

Three failed probes mark a part unavailable: its route answers 503 and the shell greys it out. The registry is in memory; SDR Manager and the decoders register again when the app answers 404, so a restarted app relearns them in seconds.

## Listeners and routing

The app serves three listeners (`sentinel_app/listeners.py`), each wrapped in a `FrontDoor` (`backend/core/front_door.py`):

| Listener | For | Serves |
|---|---|---|
| :8080 (HTTP), :8444 ([HTTPS](../https.md)) | Browsers | Everything except `/internal/*` |
| 127.0.0.1:8081 | SDR Manager and the decoders on this machine | Only `/internal/*`, `/api/settings*` and `/health` |

- The front door also caps request bodies (16 MiB, 4 GiB for the recording upload) and compresses static build output.
- Paths registered by a part in another process (`/api/sdr-manager/local/…`) are forwarded to it by `backend/core/registry_proxy.py`, under the same front door.
- SSE and WebSockets are streamed as is: don't add buffering.

## Restarts

The service manager restarts a process that dies. If the app goes down, SDR Manager and the decoders keep running. Every section's tables are in one `sentinel.db` in the data folder ([Storage](storage.md)).

## More

- [Data flows](data-flows.md): each section, online and off grid
- [Radios and decoding](radios.md)
- [Storage and caching](storage.md)
- [Event bus and security](bus-and-security.md)
- [Code map](../development/code-map.md)
