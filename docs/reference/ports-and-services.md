# Ports and services

Every process or container, its job, ports and data: first for Sentinel installed with `./install.sh`, then [in Docker](#in-docker).

## Native install

### Processes

Each is a systemd unit on Linux and a launchd agent on macOS. `sentinel status` lists them; `sentinel logs <process>` shows one's log.

| Process | Job | Data (in the data folder) |
|---|---|---|
| `app` | The main app: the UI, settings, alerts, offline maps, every section, the radio hub, SDR hosts on other computers and the in-app guide, in one process | `sentinel.db`, `recordings/`, `tiles/`, `config/`, `data-files/` |
| `sdr-manager-local` | SDR Manager: this computer's dongles. Its own process, so dongles keep streaming while the app restarts | `sdr-manager-local/` |
| `decoder <kind>` | One per decoder switched on: `aprs` and `ais` (Direwolf), `adsb` (readsb), `voice` (dsd-fme) | — |

`SENTINEL_COMPONENTS` and `SENTINEL_MODE` in `sentinel.env` choose which parts the `app` process runs ([Configuration](../configuration.md#native-install-sentinelenv)); `sentinel decoders enable|disable` chooses the decoders.

### Ports

| Port | Process | Open to your network |
|---|---|---|
| `8080` | app (browsers, plain HTTP) | Yes |
| `8444` | app (browsers, [HTTPS](../https.md)) | Yes |
| `8081` | app's service listener: `/internal/*`, `/api/settings*` and `/health`, for SDR Manager and the decoders | No (`127.0.0.1`) |
| `8000` | sdr-manager-local (SDR Manager API, for this and other Sentinels) | Yes (`SDR_MANAGER_LOCAL_HTTP_PORT`) |
| Each dongle's output port and the one two above it (such as `1234`, `1236`) | sdr-manager-local (`rtl_tcp`, tuning) | Yes |
| `14000`–`14007` | sdr-manager-local's internal `rtl_tcp` | No (`127.0.0.1`) |
| `8090` | decoder adsb (readsb's aircraft JSON) | No (`127.0.0.1`) |
| `7355`, `7356` UDP, `7357`, `7358`, `7370` | app (the radio hub's decoder audio, as below) | Every address, as in Docker (`DECODER_SOCKETS_BIND_HOST`) |

## In Docker

Containers are named `sentinel-<service>` (`docker logs sentinel-sea`).

### Always running

| Service | Job | Data |
|---|---|---|
| `service-credentials` | Runs once: certificates and a login per service and decoder | `service_credentials` |
| `nats` | Event bus, TLS only | — |
| `redis` | The [request guard](../security-guard.md)'s shared bans and rate limits; nothing kept on restart | — |
| `app` | Core: the UI, settings, alerts, offline maps, service list | `sentinel_db` |
| `gateway` | Caddy: the one address a browser uses | — |
| `air`, `space`, `sea`, `land` | Each section | `<id>_data` |
| `sdr` | Frequencies, groups, ranges, recordings | `sdr_data`, `sdr_recordings` |
| `radio` | Radio hub: radios, spectrum, audio, decoding, IQ capture | `radio_data` |
| `sdr-manager-remote` | SDR Manager: SDR hosts on other computers | `sdr_manager_remote_data` |
| `docs` | The in-app getting-started guide (optional) | — |

### Decoders (profiles)

| Profile | Service | Decodes |
|---|---|---|
| `voice-decoder` | `voice-decoder` | Digital voice (dsd-fme) |
| `aprs` | `aprs-decoder` | APRS (Direwolf) |
| `ais` | `ais-decoder` | AIS (Direwolf 1.8) |
| `adsb` | `adsb-decoder` | ADS-B (readsb) |
| `decoder-stub` | `stub-decoder` | Nothing: a test double |

`--profile all` starts the first four.

### SDR Manager for this computer

| Profile | Service | Job | Data |
|---|---|---|---|
| `sdr-manager-local` | `sdr-manager-local` | This computer's dongles (Linux). Its own image; root, privileged, host network | `sdr_manager_local_data` |

On a Mac it is the `sdr-manager-local` command instead, not a container ([Running Sentinel in Docker](../getting-started/full-sentinel.md#running-sentinel-in-docker)). `compose.sdr-manager-local-only.yaml` ([SDR Manager only](../getting-started/sdr-manager-only.md)) runs just `service-credentials`, `app`, `gateway` and `sdr-manager-local`.

### Ports on your computer

| Port | Service | Open to your network |
|---|---|---|
| `8080` | gateway (browsers) | Yes |
| `8443` | gateway TLS entrypoint (this machine's SDR Manager) | Only with `SENTINEL_SERVICE_ENTRYPOINT_ADDRESS` |
| `4222` | nats (other hosts) | Only with `NATS_PUBLISHED_ADDRESS` |
| `8090` | adsb-decoder | Only with `SENTINEL_ADSB_DECODER_ADDRESS` |
| `8000` | sdr-manager-local (SDR Manager API, for this and other Sentinels) | Yes (`SDR_MANAGER_LOCAL_HTTP_PORT`) |
| Each dongle's output port and the one two above it (such as `1234`, `1236`) | sdr-manager-local (`rtl_tcp`, tuning) | Yes |
| `14000`–`14007` | sdr-manager-local's internal `rtl_tcp` | No (`127.0.0.1`) |

### Inside Docker only

| Port | Where | What |
|---|---|---|
| `8000` | app, sections, radio, docs | HTTP API |
| `2019` | gateway | Caddy admin API (core pushes routes); only on the internal `gateway_admin` network |
| `6379` | redis | Request guard state; only on the internal `guard_state` network, which decoders don't join |
| `7355`, `7356` UDP | radio | Voice decoder audio out, decoded voice back |
| `7357` | radio | APRS decoder audio |
| `7358` | radio | AIS decoder stereo audio |
| `7370` | radio | Stub decoder audio |

Sentinel's Docker network is pinned to `172.28.0.0/24` (`SENTINEL_NETWORK_SUBNET`). The gateway is always `172.28.0.2` (`SENTINEL_GATEWAY_ADDRESS`), the one address the [request guard](../security-guard.md) believes about who a client is. Containers get addresses from `172.28.0.128/25`. If the range clashes with a network of yours, change all three together, plus `SENTINEL_NETWORK_HOST_ADDRESS`.
