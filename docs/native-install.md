# Installing Sentinel without Docker (preview)

Native Sentinel runs as one main process plus SDR Manager and the decoders,
supervised by systemd on Linux and launchd on macOS ([ADR 0009](adr/0009-native-runtime.md)).
Docker stays the supported way to run Sentinel until the native setup has
passed in CI; this page is for trying it.

Supported: Debian, Ubuntu and Raspberry Pi OS (64-bit) on x86_64 or arm64, and
macOS on Apple Silicon with [Homebrew](https://brew.sh).

## Install

Clone the repository somewhere the `sentinel` account can read. On Linux that
means **not** inside a private home folder: Ubuntu and Raspberry Pi OS close
home folders to other accounts. `/opt/sentinel` works:

```bash
sudo mkdir -p /opt/sentinel && sudo chown "$USER" /opt/sentinel
git clone https://github.com/barrygee/sentinel.git /opt/sentinel
cd /opt/sentinel
./install.sh
```

Run it as yourself, not with sudo. It asks for sudo when a step changes the
system, and it is safe to run again. It:

1. downloads uv (pinned and checked in `scripts/install/decoders/pins.env`) into
   `.native/uv/`, and installs Python 3.12 into `.native/python/`
   (`UV_PYTHON_INSTALL_DIR`), so the service account never needs your home folder;
2. installs the backend's packages into `backend/.venv` with
   `uv sync --frozen --no-dev --group decoders`;
3. builds `rtl_tcp`/librtlsdr and fetches `pmtiles`, plus the decoders you pick
   ([the build scripts](../scripts/install/decoders/README.md));
4. on Linux: creates the `sentinel` system account (in `plugdev`), `/etc/sentinel`
   and `/var/lib/sentinel`, a udev rule giving RTL-SDR dongles to `plugdev`, a
   blacklist for the DVB-T TV driver, and `usbfs_memory_mb=0` at every boot; with
   `--hotspot`, a polkit rule letting the account drive NetworkManager;
5. writes `/usr/local/bin/sentinel`, which runs this checkout's `sentinel` command;
6. runs `sentinel install`, which writes the services and starts them.

`./install.sh --help` lists the options: `--decoders aprs,ais,adsb,voice` (or
`all`, which leaves out the opt-in voice decoder), `--hotspot`, `--user`,
`--no-system`, `--no-shim`, `--no-services` and `--yes`.

A decoder that is built still has to be switched on: `sudo sentinel decoders enable aprs`
(no sudo on macOS). `sentinel doctor` checks every part.

## Update

```bash
sentinel update
```

As yourself, without sudo. It refuses if tracked files in the checkout have
local changes, pulls fast-forward only, and then runs `./install.sh --update`:
the backend's packages, any decoder whose pin moved, the system files and the
services, which restart on the new code.

## Developing in an installed checkout

`install.sh` syncs without the `dev` group, so it removes pytest and ruff from
`backend/.venv`. `uv run --project backend …` puts them back.
