# Configuration

How Sentinel runs on this computer: what starts, which addresses its certificate covers, and the request guard's options. Everything else is in the app's **Settings**. You don't need to set any of it: every variable has a default.

## `sentinel.env`

`sentinel.env` is in the folder Sentinel is installed in, beside `sentinel.env.example` (`/opt/sentinel/sentinel.env` with the README's steps); `sentinel config path` prints it.

- Open it with `sudo sentinel config edit` (no `sudo` on macOS), in `$VISUAL`, `$EDITOR` or `vi`.
- After a change: `sudo sentinel restart`.
- [`sentinel.env.example`](../sentinel.env.example) lists every variable, at its default, with a comment on each. Copy in only the lines you need.
- It holds this install's own settings: never commit it.

The web page's ports (8080, 8444), the folders, the credentials and the guard's own networks are fixed by the `sentinel` launcher: a line for one of them in `sentinel.env` does nothing.

## What runs

| Variable | Default | Set it to |
|---|---|---|
| `SENTINEL_MODE` | `full` | `sdr-manager-local-only` for [SDR Manager only](getting-started/sdr-manager-only.md): no maps, just this computer's dongles, shared with other Sentinels |
| `SENTINEL_COMPONENTS` | everything the mode allows | A comma-separated list of the parts to run: `air`, `space`, `sea`, `land`, `sdr`, `radio` (the radio hub), `docs` (the in-app guide), `sdr-manager-remote`; `core` alone runs none of them |

Decoders are built by `./install.sh --decoders …` and switched on and off with `sudo sentinel decoders enable|disable <kind>`, not here ([Decoders](native-install.md#decoders)).

## Data sources

Sentinel reads no third-party live feed ([ADR 0011](adr/0011-offgrid-only.md)): live data comes only from your own radios, on this computer, your network or other Sentinels. Anything else it downloads only when you press a button in Settings: the map areas below, satellite orbits (**SPACE › Data Source**, where each category's address can be changed) and the UK repeater list (**LAND › UPDATE NOW**).

| Variable | Default | Set it to |
|---|---|---|
| `ADSB_OFFGRID_URL` | this computer's ADS-B decoder (`127.0.0.1:8090`) | An ADS-B decoder elsewhere: `http://<host>:8090/data/aircraft.json` |
| `OFFLINE_BASEMAP_SOURCE_URL` | newest Protomaps build | A fixed or self-hosted basemap archive |
| `OFFLINE_TERRAIN_SOURCE_URL` | Mapterhorn | Another Terrarium-format terrain archive |

## Decoders

Each decoder reads only its own variables from `sentinel.env`:

| Variable | Decoder | Set it to |
|---|---|---|
| `SENTINEL_ADSB_SDR_MANAGER_API` | ADS-B | Your SDR host, `http://<sdr-manager-host>:8000`, to log what the dongle is tuned to (not yet for a host serving HTTPS: the decoder logs that it can't read it) |
| `SENTINEL_ADSB_RTL_TCP_HOST` / `_PORT` | ADS-B | A fixed dongle, before one is picked in Settings (port default `2345`) |
| `READSB_EXTRA_ARGS`, `APRS_EXTRA_ARGS`, `AIS_EXTRA_ARGS`, `DSD_EXTRA_ARGS` | ADS-B, APRS, AIS, voice | Extra command-line options for readsb, Direwolf or dsd-fme |

## SDR Manager

`SDR_MANAGER_LOCAL_*` set how this computer's SDR Manager runs; every one is in `sentinel.env.example` with its default and a comment. The ones you might change:

| Variable | Default | Set it to |
|---|---|---|
| `SDR_MANAGER_LOCAL_HTTP_PORT` | `8000` | Another port, if 8000 is taken (other Sentinels then add this computer on it) |
| `SDR_MANAGER_LOCAL_MAX_DEVICES` | `8` | The most dongles it runs, up to 64 |
| `SDR_MANAGER_LOCAL_LIBRTLSDR_PATH` | the one `install.sh` built | Another librtlsdr |
| `SDR_MANAGER_LOCAL_HOTSPOT_*` | hotspot off | Linux hotspot details (network, interface, confirm time); `./install.sh --hotspot` sets it up |

`SDR_MANAGER_REMOTE_*` tune how often SDR hosts are checked and how long a call may take; the defaults suit a home network. After a change: `sudo sentinel restart`.

## HTTPS

| Variable | Default | Set it to |
|---|---|---|
| `SENTINEL_WEB_HOSTNAMES` | none (`localhost` and `127.0.0.1` only) | The addresses you open Sentinel by from other devices, e.g. `192.168.5.67,sentinel.local` |

After a change: `sudo sentinel restart`. Trusting it on each device: [HTTPS](https.md).

## Request guard

What each check does, and how to switch on the optional ones: [Request guard](security-guard.md).

| Variable | Default | Set it to |
|---|---|---|
| `GUARD_ENABLED` | `true` | `false` to accept every request (not advised) |
| `GUARD_PASSIVE_MODE` | `false` | `true` to log what would be refused without refusing |
| `GUARD_ACCESS_ENFORCEMENT` | `enforce` | `log` to log, not refuse, callers outside a route's caller classes |
| `GUARD_CLIENT_NETWORKS` | private ranges | Where browsers may use Sentinel from |
| `SENTINEL_ALLOWED_HOSTS` | empty | The names you open Sentinel by, e.g. `sentinel.lan,pi.local`. IP addresses and `localhost` always work ([host names](security-guard.md#host-names)) |
| `GUARD_SERVICE_HOSTS` | empty | Other machines whose services may call this one with a credential |
| `GUARD_DECODER_HOSTS` | empty | Decoders on other machines, by IP |
| `GUARD_PEER_NETWORKS` | client networks | Other machines' SDR Managers |
| `GUARD_EXEMPT_IPS` | empty | Addresses that skip rate limits |
| `GUARD_IP_ALLOWLIST` / `_BLOCKLIST` | empty | Addresses always let in / always refused |
| `GUARD_ALLOWED_REFERRER_DOMAINS` | empty | The names you open Sentinel by, to require them on settings changes |
| `GUARD_ENFORCE_HTTPS`, `GUARD_TRUST_FORWARDED_PROTO` | `false` | `true` only behind your own TLS front end |
| `GUARD_CORS_ALLOW_ORIGINS` | empty | Origins allowed to call the API from another site |
| `GUARD_IPINFO_TOKEN`, `GUARD_BLOCKED_COUNTRIES`, `GUARD_ALLOWED_COUNTRIES` | empty | Country rules (token from ipinfo.io) |
| `GUARD_BLOCK_CLOUD_PROVIDERS` | empty | `AWS,GCP,Azure,DigitalOcean,Linode,Vultr` (any of) |
| `GUARD_EMERGENCY_MODE`, `GUARD_EMERGENCY_ALLOWLIST` | `false`, empty | Lockdown to the allowlist |
| `GUARD_LOG_FORMAT` | `text` | `json` |
| `GUARD_AGENT_API_KEY`, `GUARD_AGENT_PROJECT_ID`, `GUARD_AGENT_ENDPOINT`, `GUARD_ENABLE_DYNAMIC_RULES` | empty / `false` | The hosted Guard Core dashboard (sends events off this machine) |
| `GUARD_ENABLE_OTEL`, `GUARD_OTEL_ENDPOINT`, `GUARD_ENABLE_LOGFIRE` | `false` / empty | Telemetry |

`/api/docs` opens only from this machine.

## Anything else

Other backend settings in `backend/config.py` (cache times, timeouts) may be set in `sentinel.env` too: every process reads it. For example:

```bash
ADSB_TTL_MS=5000
```

Then `sudo sentinel restart`.
