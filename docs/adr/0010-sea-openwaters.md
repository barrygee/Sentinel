# 0010. Sea: ships from Open Waters `/v1`, with per-source credit

Date: 2026-12-14
Status: superseded by ADR 0011 (off grid only): Sea's online feed, its token, coverage area and per-source credits were removed, and ships now come only from the operator's own AIS decoder. Before that: accepted, done. Built in PRs #833 (provider-neutral names), #834 (the `/v1` reader), #835 (the Sea UI) and the PR that added this record (attribution and docs, and the removal of the old feed's upgrade steps: an install set up before 2026-12-14 must set Settings › SEA › Data Source to the Open Waters URL by hand).

Supersedes in part [ADR 0005](0005-sea-ais-vessel-tracking.md): its online feed, its key and its worldwide default coverage. The vessel store, watchdog cadence, snapshot cache and map from ADR 0005 still stand.

## Context

The online feed chosen in ADR 0005 stopped issuing keys and shuts down on 31 Dec 2026 UTC, so without a change live ships stop on 1 Jan 2027. [Open Waters](https://openwaters.io/ais/) is the replacement. It relays open national feeds (Kystverket and BarentsWatch for Norway, Digitraffic for Finland), AISHub, and volunteer receivers.

It offers two APIs. `/v0` copies the old feed's wire format. `/v1` is its own. It is free without a key, and its limits depend on the tier (read 2026-12-13):

| | Anonymous | Personal (free token) | Contributor | Paid |
|---|---|---|---|---|
| Streams | 2 per IP | 2 | 5 | 5–10 |
| Area | 100 sq° (10°×10°) | 400 sq° (20°×20°) | unlimited | by plan; the whole world only on World |
| Commercial use | no | no | yes | yes |

The whole world is refused below the World tier. Each source's data keeps its own licence:

- **Kystverket / BarentsWatch:** NLOD 2.0, with a credit.
- **Digitraffic:** CC BY 4.0. Credit it and say that the data was changed.
- **Volunteer receivers:** each reception is CC0, but a public map or screenshot of the aggregate carries the ODbL 1.0 notice. Publishing a map or report from a derived database triggers ODbL share-alike.
- **AISHub:** credit "AISHub contributors". Passing raw positions or tracks on to others is forbidden, for existing members from 1 Jan 2027.
- **All:** keep each record's `source` when caching or exporting it, and credit every source in view, in the map's attribution control.

## Decision

- **Use the native `/v1/stream`**, not `/v0`. `/v0` exists for migration and would tie Sentinel to a copy of a dead format. `/v1` tags every event with its `source`, which the licences need, and says its limits in a `welcome` frame. Each event is mapped onto the envelope the store already takes, so there is still one ingest path.
- **The token is optional.** No token means anonymous. The setting and env var are provider-neutral (`sea.aisApiKey`, `AIS_API_KEY`).
- **Default coverage is a box round `app.location`**, sized to the tier's area cap (10° anonymous, 20° personal). A stored worldwide box becomes this default. A custom box over the cap gets the `over-limit` status and no reconnects. No location and no box gives `no-coverage-area`.
- **Keep the slow reconnect ladder.** Open Waters allows only a few connects a minute per address (10 anonymous, seen live).
- **Every vessel keeps its `source`**, in memory and in `sea_vessel_cache`. Off grid it is `sdr`.
- **The Sea map credits each source in view.** `controls/data-credit/` turns the sources of the vessels on screen into credits: one for Kystverket, BarentsWatch, Digitraffic, AISHub, and one for all volunteer receivers (`station:`, `udp:`, `mmsi:`, `peer:`). Any other source gets a plain "Open Waters AIS" credit. Each credit is an empty map source with an `attribution`, shown only while its ships are on screen, so it joins the basemap credit in MapLibre's own control. It shows on load and hides on the first move, like the basemap credit. The full list stays under "Map data credits" in Settings and in `NOTICE`. Off grid nothing is credited: the ships come from the operator's own radio.

## Consequences

- Sea works online with no key. The area is small without a token: 10°×10° round the operator.
- **Non-commercial use only** on the anonymous and free personal tiers. Commercial use needs a paid or contributor tier from Open Waters.
- **Operator warning: don't expose Sentinel publicly.** Sentinel is meant for its operator's own view on their own network. Making it reachable from the internet passes ship positions and tracks on to others: that is redistribution. AISHub's terms forbid it, and ODbL asks for the derived data to be shared. This is the operator's responsibility, and the README and `NOTICE` say so.
- UK coverage may be thinner than the old feed's was, and Open Waters loses the positions it relayed from that feed when it shuts down.
- Open Waters has no SLA on its free tiers, and doesn't document cache or retention limits.
- The `source` column means warm-start vessels keep their credit after a restart.
