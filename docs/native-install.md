# Installing Sentinel

Sentinel runs as one main process plus SDR Manager and the decoders,
supervised by systemd on Linux and launchd on macOS ([ADR 0009](adr/0009-native-runtime.md)).

Supported: Linux (Debian, Ubuntu, Raspberry Pi OS 64-bit) on x86_64 or arm64,
and macOS on Apple Silicon with [Homebrew](https://brew.sh).

## Install

Clone the repository somewhere the `sentinel` account can reach. On Linux that
means every folder down to the checkout must let other accounts pass through:
Debian 13 and newer Raspberry Pi OS make home folders private (0700), and
`install.sh` stops before changing anything if the account can't get in, with
the fix. `/opt/sentinel` always works:

```bash
sudo mkdir -p /opt/sentinel && sudo chown "$USER" /opt/sentinel
git clone https://github.com/barrygee/sentinel.git /opt/sentinel
cd /opt/sentinel
./install.sh
```

Run it as yourself, not with sudo (it refuses `sudo` on a checkout you own). It
asks for sudo when a step changes the system, and it is safe to run again:
anything already at its pinned version is skipped. In order, it:

1. checks the machine;
2. puts uv (pinned, with a SHA-256 per platform, in
   `scripts/install/decoders/pins.env`) in `.native/uv/` and Python 3.12 in
   `.native/python/`, both inside the checkout, so the service account never
   needs your home folder;
3. syncs `backend/.venv` with `uv sync --frozen --no-dev --group decoders`;
4. builds librtlsdr (for SDR Manager) and pmtiles (for offline maps), then the
   decoders you choose ([the build scripts](../scripts/install/decoders/README.md)).
   If librtlsdr or pmtiles fails, the install stops; if a decoder fails, it is
   reported at the end and the rest still installs;
5. on Linux, with sudo: the `sentinel` system account and the `plugdev` group,
   librtlsdr's udev rule, the DVB-T driver blacklist (unloading the drivers if
   they are loaded), unlimited USB buffer memory (`usbfs_memory_mb=0`) at
   every boot, and the polkit rules `--polkit` and `--hotspot` ask for;
6. writes `/usr/local/bin/sentinel`, a shim that runs this checkout's
   `sentinel` command (it never replaces another program of that name);
7. runs `sentinel install`, which writes the folders, `sentinel.env`, the
   credentials and the services, and starts everything, then switches on the
   decoders that were built.

Sentinel's settings, data and logs stay inside the checkout: `sentinel.env`
beside `sentinel.env.example`, the data in `data/` and, on macOS, the logs in
`logs/`, all ignored by git. Deleting the checkout after `sentinel uninstall`
leaves nothing of Sentinel behind. Over an install made before this layout
(data in `/var/lib/sentinel/` and `/etc/sentinel/`, or
`~/Library/Application Support/Sentinel/` and `~/Library/Logs/Sentinel/`),
`sentinel install` stops the services and moves that data in, unless `data/`
already holds something, in which case it says the old folder is still there.

## Decoders

A decoder turns a dongle's signal into data for a section:

| Decoder | Section | Program |
|---|---|---|
| `aprs` | Comms: amateur radio positions | Direwolf |
| `ais` | Sea: ships, off grid | Direwolf |
| `adsb` | Air: aircraft | readsb |
| `voice` | SDR: DMR, P25 and NXDN audio | dsd-fme |

Choose them with `--decoders`, for example `--decoders aprs,adsb`; `all` is
`aprs,ais,adsb`, and `none` builds none. Without `--decoders`, `install.sh` asks
on a terminal, and builds `all` otherwise (`--yes` takes that default without
asking). The voice decoder is never built unless you name it: it compiles
mbelib, whose AMBE/IMBE vocoders are patent-encumbered.

The choice is saved, so `sentinel update` rebuilds the same decoders. To change
it, run `./install.sh --decoders …` again with every decoder you want. A decoder
can be switched off and on without rebuilding:
`sudo sentinel decoders disable aprs` and `sudo sentinel decoders enable aprs`
(no sudo on macOS). `sentinel doctor` checks every part and says how to fix
what it finds.

## Options

`./install.sh --help` lists them all. The main ones:

| Option | What it does |
|---|---|
| `--decoders LIST` | the decoders to build and switch on (above) |
| `--yes` | ask nothing, and take the defaults |
| `--hotspot` | Linux: let SDR Manager run a Wi-Fi hotspot. Writes a polkit rule letting the service account drive NetworkManager, and turns `SDR_MANAGER_LOCAL_HOTSPOT_CONTROL_ENABLED` on in `sentinel.env`. Needs NetworkManager (`nmcli`) |
| `--polkit[=GROUP]` | Linux: let members of `GROUP` (default `sentinel-admin`, which you are added to) start, stop and restart Sentinel's units without sudo |
| `--user NAME` | the Linux account the services run as (default `sentinel`) |
| `--no-system`, `--no-shim`, `--no-service` | skip step 5, 6 or 7 |
| `--force` | rebuild every program, even one already at its pin |

The options are saved in `.native/install-options` for `sentinel update`
(except `--yes` and `--force`).

## Update

```bash
sentinel update
```

As yourself, without sudo. It runs `git pull --ff-only` in the checkout. If
that brought anything new, it runs `./install.sh --reuse-options`, which
rebuilds only what moved, rewrites the services and restarts everything on the
new code. If nothing changed, it does nothing.

## Developing in an installed checkout

`install.sh` syncs without the `dev` group, so it removes pytest and ruff from
`backend/.venv`. `uv run --project backend …` puts them back.
