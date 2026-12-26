# Data flows

Each section's data from source to map. Every source is the operator's own: a radio, a receiver on their network, or data they load ([ADR 0011](../adr/0011-offgrid-only.md)). There is no online mode.

## Air

*Figure: Aircraft from your own receiver, through Air's cache, to the map and to emergency alerts. Air reads no online feed.*

```mermaid
flowchart TB
    subgraph airOffgrid["YOUR RADIO"]
        sdrHostDongle["SDR host dongle<br/>1090 MHz"] --> readsb["adsb-decoder<br/>readsb"]
    end
    readsb --> router["air: router<br/>+ SQLite cache"]
    router --> map["AIR map"]
    router --> tracker["SquawkTracker"]
    tracker -- "notifications.raise" --> core["core: alerts over SSE"]
    class airOffgrid offgrid
```

- The map asks Air for aircraft within 250 nm of its centre every few seconds; Air answers from cache or the decoder, centred on the receiver ([Storage](storage.md#caching)).
- Opening Air reserves the SDR host's dongle through sdr-manager-remote and tunes it to 1090 MHz. readsb reads IQ directly; the decoder finds its dongle via `/api/sdr/adsb/config`.
- Every snapshot feeds the `SquawkTracker`. With no map open, `AdsbWatcher` fetches on its own interval, so emergencies are still caught. The map only highlights; it never raises the alert.

## Space

*Figure: TLEs the operator downloads (CelesTrak, or any URL they type) or uploads, stored and propagated with SGP4.*

```mermaid
flowchart TB
    subgraph spaceOffgrid["YOU LOAD"]
        upload[".txt upload"]
        typedUrl["CelesTrak, or a URL<br/>the operator types"]
    end
    upload --> tle["sentinel.db: TLEs"]
    typedUrl -- "UPDATE TLE,<br/>once per click" --> tle
    tle --> sgp4["SGP4"]
    sgp4 --> map["SPACE map:<br/>positions, tracks, footprints"]
    sgp4 --> passes["passes"]
    passes --> sched["browser: pass scheduler"]
    sched --> tune["alert, auto-tune, record"]
    class spaceOffgrid offgrid
```

- SGP4 runs in the Space service, so positions and passes need no internet once TLEs are stored.
- Nothing refreshes TLEs in the background. A stored one is used for 30 days (`TLE_MANUAL_TTL_MS`); after that its satellite has no position until a newer TLE is imported.
- The pass scheduler runs in the browser: alerts and auto-tune need a tab open.

## Sea

*Figure: Ships from your own receiver, through the AIS decoder and one vessel store, to the map. Sea reads no online feed.*

```mermaid
flowchart TB
    subgraph seaOffgrid["YOUR RADIO"]
        dongle["Dongle 161.975 /<br/>162.025 MHz"] --> hub["radio hub<br/>stereo PCM"] --> dec["ais-decoder"]
        dec -- "decode.ais.*" --> adapter["ais_decode:<br/>AIS envelope"]
    end
    adapter --> store["AisVesselStore<br/>by MMSI"]
    store --> snap["sea_vessel_cache<br/>every 30 seconds"]
    store --> map["SEA map ≤ 1 update/s"]
    class seaOffgrid offgrid
```

- `ais_decode` is the store's only way in. Don't add a second ingest path.
- `sea_ais_receiver` keeps the radio chosen in `sea.aisSdrRadioId` decoding, whether or not a browser is open.
- `vessel_upkeep` restores the last snapshot at start, then drops ships not heard for 30 minutes and saves the picture.
- The map pushes to MapLibre at most once a second, and only when the source has loaded.

## Comms

*Figure: Repeaters from the list you downloaded or stored, else the built-in copy; APRS from your radio or a KISS TNC.*

```mermaid
flowchart TB
    subgraph commsOffgrid["YOUR SOURCES"]
        bundled["uk_repeaters.json<br/>built in"]
        aprs["APRS dongle → radio hub<br/>→ aprs-decoder"]
        kiss["KISS TNC<br/>on your network"]
    end
    update["Settings › COMMS ›<br/>UPDATE NOW"] -- "downloads ukrepeater.net<br/>once per press" --> cache
    upload["Settings › COMMS ›<br/>Repeater Directory"] --> cache["sentinel.db:<br/>repeater_cache"]
    aprs -- "decode.aprs.*" --> stations["sentinel.db:<br/>APRS stations"]
    kiss -- "aprs_kiss" --> stations
    cache --> map["COMMS map"]
    bundled -. "nothing stored" .-> map
    stations --> map
    class commsOffgrid offgrid
```

- `aprs_receiver` keeps the radio chosen in `comms.aprsSdrRadioId` decoding, whether or not a browser is open; `aprs_kiss` reads the TNC at `comms.aprsKissServer` and never transmits.
- `aprs_routes` keeps the routes each station was heard over (direct, or through which digipeaters) for the APRS retention window, and each digipeater's last position for 24 hours, since they beacon rarely. The map draws the selected station's latest route; a dashed leg passes a digipeater with no known position, or comes from a gateway.
- MeshCore packets come from the companion radio in `comms.meshCompanion` and the MQTT brokers in `comms.meshBrokers`: the `sentinel_meshcore` package keeps each one connected, decodes what it hears and stores it in the `mesh_*` tables. It never publishes to a broker. The radio transmits only the messages the operator writes, from a browser signed in to send ([ADR 0012](../adr/0012-meshcore-mesh.md)).
- Each packet's route is worked out when it is read, against the nodes known by then, so a path gains names as its repeaters advert. The COMMS map reads `/api/comms/mesh/nodes`, `/links`, `/packets` and `/messages`, then follows `/api/comms/mesh/live/stream` (Server-Sent Events, one per open map).
- A stored repeater list never expires: it is served until you replace it. Only **UPDATE NOW** (`POST /api/comms/repeaters/refresh`) downloads one; if that fails, the stored list is kept. `backend/scripts/refresh_repeaters.py` regenerates the built-in copy.
- A cleanup loop deletes old stations at start and every 24 h.

## SDR

Always your own radios. Live data goes through the radio hub ([Radios and decoding](radios.md)); saved frequencies, groups, ranges and recordings through the SDR section to `sentinel.db`.

## Maps

*Figure: Core looks in your downloaded areas, then the base archive, and otherwise leaves the square blank.*

```mermaid
flowchart TB
    lookup["1. downloaded areas, newest first<br/>2. base archive in frontend/assets/tiles<br/>3. none: 204, left blank"]
    lookup --> map["Every map"]
    class lookup offgrid
```

Tiles come from core's `/api/offline-map/basemap/{z}/{x}/{y}` ([Storage](storage.md#offline-map-tiles)).
