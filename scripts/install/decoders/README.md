# Native decoder builds

Build scripts for the tools Sentinel runs outside Python when it runs without
Docker. [`install.sh`](../../../install.sh) at the checkout's root runs them
(librtlsdr and go-pmtiles always, plus the programs of the decoders chosen with
`--decoders`: Direwolf, readsb, and dsd-fme only when `voice` is named), always with `--prefix <checkout>/.native`, where the services look. Each one installs under a prefix, `<checkout>/.native` by default
(override with `--prefix` or `SENTINEL_NATIVE_PREFIX`). Versions and digests
come from [`pins.env`](pins.env). [Installing Sentinel without Docker](../../../docs/native-install.md)
covers the whole install.

| Script | Installs | Used by |
|---|---|---|
| `build-librtlsdr.sh` | `rtl_tcp`, `rtl_eeprom`, `rtl_test`, `rtl_sdr`, `librtlsdr` (kernel-driver detach on), and librtlsdr's own udev rules in `share/sentinel/udev/` | SDR Manager (`install.sh` installs the rules on Linux) |
| `build-direwolf.sh` | `direwolf` and its lookup files in `share/direwolf/` | AIS and APRS decoders |
| `fetch-pmtiles.sh` | `pmtiles` (prebuilt, checked by SHA-256) | offline map downloads |
| `build-readsb.sh` | `readsb` (RTL-SDR input compiled out) | ADS-B decoder |
| `build-dsd-fme.sh` | `dsd-fme` and the `libmbe` it links | voice decoder (opt-in) |

`build-dsd-fme.sh` is opt-in: dsd-fme cannot build without mbelib, whose
AMBE/IMBE vocoders are patent-encumbered and "for educational purposes only"
upstream. Running it compiles mbelib on your machine; nothing runs it for you.

Every script takes `--prefix <dir>`, `--force` (rebuild even if the installed
pin matches) and `--skip-prerequisites` (do not run apt or brew). Without
`--force`, a script whose pin is already installed does nothing, so running
them all again after an update rebuilds only what moved.

Prerequisites are installed with apt on Debian, Ubuntu and Raspberry Pi OS
(through sudo when not root), and with Homebrew on macOS. Supported: Linux
x86_64 and arm64, macOS on Apple Silicon.

`pins.env` also pins uv (version and per-platform SHA-256), which `install.sh`
puts in `<checkout>/.native/uv`.

While the Dockerfiles still exist, `tests/backend/test_native_decoder_pins.py`
checks that `pins.env` and the Dockerfiles pin the same versions.

## Running a decoder

`sentinel run decoder <kind>` (`voice`, `aprs`, `ais`, `adsb` or `stub`) runs a
decoder's entrypoint from the checkout with the backend venv's Python, and is
what the systemd units and LaunchAgents start. The APRS and AIS entrypoints
need the `decoders` dependency group (aprslib and pyais, pinned to the images'
versions): `uv sync --project backend --group decoders`. Each decoder reaches
the radio hub on the main app's `http://127.0.0.1:8080` with its own token from
`<data>/credentials/<kind>-decoder/`; the ADS-B decoder serves
`aircraft.json` on `127.0.0.1:8090`, where the app's Air reads it
(`sentinel_app/decoders.py`).
