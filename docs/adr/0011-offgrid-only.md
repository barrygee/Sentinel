# 0011. Off grid only: no third-party live data

Date: 2026-12-14
Status: accepted, done (2026-12-17). Built in the sessions of [the off-grid-only plan](../plans/offgrid-only.md), one PR each: #838 (this record and the plan), #839 (Air), #840 (Sea), #841 (Land), #842 (Land's UPDATE NOW), #843 (Space), #844 and #845 (the shared mode machinery, backend then frontend), #846 (config defaults and goldens), #847 (outbound lockdown and the guard test), #849 (dead code), and the PR that marked this record done (docs, the unused `sdr.digitalDecodeDefault` setting, and native-smoke on Linux and macOS).

Supersedes [ADR 0010](0010-sea-openwaters.md): Sea's Open Waters reader is removed. It also supersedes the online feed parts of [ADR 0005](0005-sea-ais-vessel-tracking.md), which ADR 0010 had already replaced.

## Context

Sentinel has two kinds of data:

- **Its own radios.** These are local SDRs, decoders and receivers on the operator's LAN (tar1090/readsb, an APRS KISS TNC), plus remote Sentinels and SDR Managers that the operator connects over the internet.
- **Third-party live feeds.** In ONLINE mode it reads them as well:
    - Air: adsb.lol by default; adsb.fi and airplanes.live can be set.
    - Sea: Open Waters `/v1`.
    - Land: APRS-IS, and the UK repeater directory, fetched from ukrepeater.net every day.
    - Space: Celestrak TLE groups, fetched automatically every 6 h.
    - Maps: the OpenFreeMap planet basemap.

The feeds bring rate limits, a daily-call quota, keys, licence and credit duties, non-commercial terms (Open Waters, AISHub) and redistribution risk. They also bring a whole second code path behind `app.connectivityMode` and every section's `sourceOverride`. New installs already start OFF GRID. The owner wants Sentinel to rely only on its own receivers.

## Decision

- **Sentinel is off grid only.** It reads no third-party live feed. Air, Sea and Land show only what the operator's own radios hear, local or remote. Space works out passes from TLEs the operator uploads or downloads with a click.
- **Remove the online mode completely:**
    - `app.connectivityMode`
    - every `<section>.sourceOverride`
    - the online URL settings (`air.onlineDataSourceURL`, `sea.onlineUrl`, `space.onlineUrl(s)`)
    - the Air quota (`onlineDailyCallLimit`, `squawkWatchOnlineIntervalSec`)
    - Sea's key, coverage boxes and per-source credits
    - Land's APRS-IS settings (`aprsIsServer`, `aprsCallsign`, `aprsRangeKm`, `aprsRangeOrigin`)
    - the online basemap styles
  - the automatic daily ukrepeater.net refresh (the repeater list is never fetched in the background)

    Nothing is kept behind a flag.

- **Kept, because each is the operator's own source or an explicit one-off action:**
    - remote Sentinels and SDR Managers (`sdr-manager-remote`)
    - Air's off-grid URL (a LAN tar1090/readsb)
    - Land's APRS KISS TNC
    - Space's TLE upload, and its **UPDATE TLE** download. Each satellite category has a built-in source URL (CelesTrak) that the operator can change (`space.tleSourceUrls` stores only the changed ones). Nothing is downloaded until they click. A future Sentinel website is meant to become the built-in source
    - the bundled repeater, PMR446 and satellite-radio data
    - offline-map downloads: a one-off download the operator starts in Settings
  - a manual repeater update: Settings › LAND gets an **UPDATE NOW** button that downloads the ukrepeater.net list once when the operator presses it. The bundled `backend/data/uk_repeaters.json` serves until then, and the existing JSON editor (`/api/land/repeaters/file`) still works
- **Fresh installs only.** There are no installs to upgrade, so removed settings are just dropped from `default_config.json`, the settings registry and the seed. There is no data migration and no notice.
- **Outbound HTTP is narrowed.** After the removal, the runtime makes outbound requests only to the operator's hosts (LAN or remote Sentinels), the TLE source URL when the operator clicks **UPDATE TLE**, and the offline-map source while a download runs. A guard test fails if a third-party feed host appears in runtime code again.

## Consequences

- No third-party feed limits, keys, quotas or licence duties. Sea's AISHub/ODbL redistribution warning no longer applies.
- Coverage is only as wide as the operator's receivers. With no SDR, a section shows the "no source" card (`NoDataOverlay`).
- The basemap is always the offline style: downloaded regions show detail, and everywhere else stays plain.
- Space TLEs go stale unless the operator refreshes them by upload or with **UPDATE TLE**. The manual TTL (30 days) applies.
- A large amount of code, tests, e2e fixtures and parity goldens is deleted.

## Addendum (2026-12-24): MeshCore MQTT brokers

COMMS's MESH layer ([ADR 0012](0012-meshcore-mesh.md)) reads MeshCore packets from the operator's own companion radio (over Bluetooth, USB or the LAN) and from **MQTT brokers the operator types in**, on the LAN or on the internet (for example a community broker such as LetsMesh). This is allowed on the same basis as remote Sentinels: the operator chooses and enters every broker. No broker host is built into Sentinel, nothing connects until one is entered, and the third-party feed guard test still applies to every built-in host.
