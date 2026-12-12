# Installing Sentinel without Docker (preview)

Native Sentinel runs as one main process plus SDR Manager and the decoders,
supervised by systemd on Linux and launchd on macOS ([ADR 0009](adr/0009-native-runtime.md)).
Docker stays the supported way to run Sentinel until the native setup has
passed in CI; this page is for trying it.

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
4. builds the decoders' programs into `.native/`
   ([the build scripts](../scripts/install/decoders/README.md)): librtlsdr,
   Direwolf, readsb and pmtiles by default;
5. on Linux, with sudo: the `sentinel` system account and the `plugdev` group,
   librtlsdr's udev rule, the DVB-T driver blacklist (unloading the drivers if
   they are loaded) and unlimited USB buffer memory (`usbfs_memory_mb=0`) at
   every boot;
6. writes `/usr/local/bin/sentinel`, a shim that runs this checkout's
   `sentinel` command (it never replaces another program of that name);
7. runs `sentinel install`, which writes the folders, `sentinel.env`, the
   credentials and the services, and starts everything.

`./install.sh --help` lists the options. The main ones:

| Option | What it does |
|---|---|
| `--decoders LIST` | the programs to build, from `librtlsdr`, `direwolf`, `readsb`, `pmtiles`, `dsd-fme` |
| `--with-dsd-fme` | also build dsd-fme for the voice decoder. Opt-in: it compiles the patent-encumbered mbelib |
| `--polkit[=GROUP]` | Linux: let members of `GROUP` (default `sentinel-admin`, which you are added to) start, stop and restart Sentinel's units without sudo |
| `--user NAME` | the Linux account the services run as (default `sentinel`) |
| `--no-system`, `--no-shim`, `--no-service` | skip step 5, 6 or 7 |

The options are saved in `.native/install-options` for `sentinel update`.

A decoder whose program is built still has to be switched on:
`sudo sentinel decoders enable aprs` (no sudo on macOS). `sentinel doctor`
checks every part and says how to fix what it finds.

## Update

```bash
sentinel update
```

As yourself, without sudo. It runs `git pull --ff-only` in the checkout. If
that brought anything new, it runs `./install.sh --reuse-options`, which
rebuilds only what moved, rewrites the services and restarts everything on the
new code. If nothing changed, it does nothing.

## Moving from Docker

Stop the stack (`docker compose stop`, not `down -v`), then:

```bash
sudo sentinel import-docker --force    # no sudo on macOS
sentinel start
```

It copies the volumes into the native data folder, merging every section's
database into one `sentinel.db`, and carries over the deployment CA, the
recordings, offline maps and the settings that still apply. Docker's volumes
are only read. `--force` is needed once `sentinel install` has already started
the app, and keeps every file it replaces as `*.before-import-docker`.
`sentinel import-docker --help` lists the options.

## Developing in an installed checkout

`install.sh` syncs without the `dev` group, so it removes pytest and ruff from
`backend/.venv`. `uv run --project backend …` puts them back.
