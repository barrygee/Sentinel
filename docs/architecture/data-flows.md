# Data flows

Each section's data from source to map, with the **ONLINE** and **OFF GRID** paths drawn apart. Which one is live: the section's **Source Override**, else **App Wide Connectivity Mode** (`resolve_effective_mode`, `resolve_domain_urls` in `backend/utils.py`).

## Air

*Figure: Aircraft from adsb.lol online or your own receiver off grid, through Air's cache, to the map and to emergency alerts.*

```mermaid
flowchart TB
    subgraph airOnline["ONLINE"]
        adsblol["adsb.lol"]
    end
    subgraph airOffgrid["OFF GRID"]
        sdrHostDongle["SDR host dongle<br/>1090 MHz"] --> readsb["adsb-decoder<br/>readsb"]
    end
    adsblol --> router["air: router<br/>+ SQLite cache"]
    readsb --> router
    router --> map["AIR map"]
    router --> tracker["SquawkTracker"]
    tracker -- "notifications.raise" --> core["core: alerts over SSE"]
    class airOnline online
    class airOffgrid offgrid
```

- The map asks Air for aircraft within 250 nm of its centre every few seconds; Air answers from cache or the live source ([Storage](storage.md#caching)).
- Online, adsb.lol allows 500 calls a day, so Air calls it once per `air.refreshIntervalSec` (default 60 s), whoever asks (map or watcher), and answers in between from cache. After a 429 with nothing left, it waits for adsb.lol's reset (at most 10 minutes) before trying again. `sentinel_air.services.online_quota` counts every call per feed host each UTC day, adsb.lol's day (`adsb_online_call`, so restarts keep the count), takes each host's limit from `air.onlineDailyCallLimit` when above 0, else its `X-RateLimit-Limit` (`;w=86400`), else 500 for the default feed only (a host with none is counted without warnings), serves it at `GET /api/air/adsb/online-quota` (the map banner and Settings › AIR › Online API Usage) and raises one `notifications.raise` alert per day each when 80% is used and when it runs out.
- Off grid, opening Air reserves the SDR host's dongle through sdr-manager-remote and tunes it to 1090 MHz. readsb reads IQ directly; the decoder finds its dongle via `/api/sdr/adsb/config`.
- Every snapshot feeds the `SquawkTracker`. With no map open, `AdsbWatcher` fetches on its own interval, so emergencies are still caught. The map only highlights; it never raises the alert.

## Space

*Figure: TLEs from CelesTrak online or a stored or uploaded copy off grid, propagated with SGP4.*

```mermaid
flowchart TB
    subgraph spaceOnline["ONLINE"]
        celestrak["CelesTrak"]
    end
    subgraph spaceOffgrid["OFF GRID"]
        stored["Stored TLEs<br/>or a .txt upload"]
    end
    celestrak --> tle["space.db: TLEs"]
    stored --> tle
    tle --> sgp4["SGP4"]
    sgp4 --> map["SPACE map:<br/>positions, tracks, footprints"]
    sgp4 --> passes["passes"]
    passes --> sched["browser: pass scheduler"]
    sched --> tune["alert, auto-tune, record"]
    class spaceOnline online
    class spaceOffgrid offgrid
```

- SGP4 runs in the Space service, so positions and passes need no internet once TLEs are stored.
- The pass scheduler runs in the browser: alerts and auto-tune need a tab open.

## Sea

*Figure: Open Waters online or the AIS decoder off grid, both feeding one vessel store.*

```mermaid
flowchart TB
    subgraph seaOnline["ONLINE"]
        openwaters["Open Waters /v1 WebSocket<br/>one stream, box round your location"]
    end
    subgraph seaOffgrid["OFF GRID"]
        dongle["Dongle 161.975 /<br/>162.025 MHz"] --> hub["radio hub<br/>stereo PCM"] --> dec["ais-decoder"]
        dec -- "decode.ais.*" --> adapter["ais_decode:<br/>AIS envelope"]
    end
    openwaters --> store["AisVesselStore<br/>by MMSI"]
    adapter --> store
    store --> snap["sea_vessel_cache<br/>every 30 seconds"]
    store --> map["SEA map ≤ 1 update/s"]
    class seaOnline online
    class seaOffgrid offgrid
```

- Both sources feed **one** store, so tracks, types and the cache are identical either way. Don't add a second ingest path.
- Off grid, never start the Open Waters reader: it burns the reconnect ladder.
- Online, a watchdog reports silence after 2 minutes but reconnects slowly. Don't speed it up: Open Waters allows only a few connects a minute per address.
- The map pushes to MapLibre at most once a second, and only when the source has loaded.
- Each vessel keeps the Open Waters `source` that heard it (`sdr` off grid). The map credits each source in view, as their licences ask ([ADR 0010](../adr/0010-sea-openwaters.md)).

## Land

*Figure: Repeaters from a daily download online or the built-in copy off grid; APRS always from your radio.*

```mermaid
flowchart TB
    subgraph landOnline["ONLINE"]
        ukr["ukrepeater.net<br/>daily"]
    end
    subgraph landOffgrid["OFF GRID"]
        bundled["uk_repeaters.json<br/>built in"]
        aprs["APRS dongle → radio hub<br/>→ aprs-decoder"]
    end
    ukr --> cache["land.db:<br/>repeater_cache"]
    bundled -. "fallback" .-> cache
    aprs -- "decode.aprs.*" --> stations["land.db:<br/>APRS stations"]
    cache --> map["LAND map"]
    stations --> map
    class landOnline online
    class landOffgrid offgrid
```

- `backend/scripts/refresh_repeaters.py` regenerates the built-in copy.
- A cleanup loop deletes old stations at start and every 24 h.

## SDR

Always your own radios. Live data goes through the radio hub ([Radios and decoding](radios.md)); saved frequencies, groups, ranges and recordings through the SDR service to `sdr.db`.

## Maps

*Figure: Online, tiles come from the internet. Off grid, core looks in your downloaded areas, then the base archive, and otherwise leaves the square blank.*

```mermaid
flowchart TB
    subgraph mapOnline["ONLINE"]
        web["Online tile source"]
    end
    subgraph mapOffgrid["OFF GRID"]
        lookup["1. downloaded areas, newest first<br/>2. base archive in frontend/assets/tiles<br/>3. none: 204, left blank"]
    end
    web --> map["Every map"]
    lookup --> map
    class mapOnline online
    class mapOffgrid offgrid
```

Off grid, tiles come from core's `/api/offline-map/{basemap,terrain}/{z}/{x}/{y}` ([Storage](storage.md#offline-map-tiles)).
