# Ports and services

Every process, its job, ports and data.

## Processes

Each is a systemd unit on Linux and a launchd agent on macOS. `sentinel status` lists them; `sentinel logs <process>` shows one's log.

| Process | Job | Data (in the data folder) |
|---|---|---|
| `app` | The main app: the UI, settings, alerts, offline maps, every section, the radio hub, SDR hosts on other computers and the in-app guide, in one process | `sentinel.db`, `recordings/`, `tiles/`, `config/`, `data-files/` |
| `sdr-manager-local` | SDR Manager: this computer's dongles. Its own process, so dongles keep streaming while the app restarts | `sdr-manager-local/` |
| `decoder <kind>` | One per decoder switched on: `aprs` and `ais` (Direwolf), `adsb` (readsb), `voice` (dsd-fme) | — |

`SENTINEL_COMPONENTS` and `SENTINEL_MODE` in `sentinel.env` choose which parts the `app` process runs ([Configuration](../configuration.md#sentinelenv)); `sentinel decoders enable|disable` chooses the decoders.

## Ports

| Port | Process | Open to your network |
|---|---|---|
| `8080` | app (browsers, plain HTTP) | Yes |
| `8444` | app (browsers, [HTTPS](../https.md)) | Yes |
| `8081` | app's service listener: `/internal/*`, `/api/settings*` and `/health`, for SDR Manager and the decoders | No (`127.0.0.1`) |
| `8000` | sdr-manager-local (SDR Manager API, for this and other Sentinels) | Yes (`SDR_MANAGER_LOCAL_HTTP_PORT`) |
| Each dongle's output port and the one two above it (such as `1234`, `1236`) | sdr-manager-local (`rtl_tcp`, tuning) | Yes |
| `14000`–`14007` | sdr-manager-local's internal `rtl_tcp` | No (`127.0.0.1`) |
| `8090` | decoder adsb (readsb's aircraft JSON) | No (`127.0.0.1`) |
| `7355`, `7356` UDP, `7357`, `7358`, `7370` | app (the radio hub's decoder audio: voice out and decoded voice back on `7355`/`7356` UDP, APRS `7357`, AIS stereo `7358`, the stub decoder `7370`) | No: `127.0.0.1` only, where the decoders dial it |
