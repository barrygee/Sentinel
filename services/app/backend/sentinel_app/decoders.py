"""Running one decoder natively: `sentinel run decoder <kind>` (ADR 0009, plan task 2.5).

Under Docker each decoder is its own image: compose gives the container a few
variables and its `credentials/<kind>-decoder/` folder, and the image holds the
entrypoint, Direwolf's config and (for APRS) the shared packet parser. Natively
the same entrypoint runs from the checkout with the backend venv's Python
(the `decoders` dependency group adds aprslib and pyais), and this module gives
it what the container gave it:

| | voice | aprs | ais | adsb | stub |
|---|---|---|---|---|---|
| hub | `SENTINEL_GATEWAY_URL` | same | same | `CONFIG_URL` (Air's `/api/sdr/adsb/config`) | same as voice |
| credential | `DECODER_CREDENTIALS_FILE` | yes | yes | none (it only serves `aircraft.json`) | yes |
| extra | | `DIREWOLF_CONFIG`, `PYTHONPATH` (`aprs_packet`) | `DIREWOLF_CONFIG` | `JSON_DIR`, `HTTP_HOST`/`HTTP_PORT` | `PCM_PORT` |

The hub is the main app's web listener on loopback (`:8080`): the decoder
routes (`/api/sdr/decoders/*`, `/api/sdr/{decode,aprs,ais}/*`) are not on the
service listener, which only serves `/internal/*`, `/api/settings*` and
`/health`. Each decoder dials the hub's PCM socket at the host the hub
advertises, which natively is loopback too.

A decoder parses untrusted radio traffic, so it is not given `sentinel.env`
whole: only its own tuning variables are read from it (`TUNING_VARIABLES`), the
values above are fixed on top (a stale Docker value such as
`http://gateway:8080` must not win), and anything exported in the real
environment wins over both, as in the app's launcher.

This module never imports `backend`: a decoder process needs none of it.
"""

from __future__ import annotations

import os
import sys
import tempfile
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from pathlib import Path

from sentinel_app.launcher import (
    ADSB_DECODER_HOST,
    ADSB_DECODER_PORT,
    DEFAULT_PORT,
    find_checkout,
    read_env_file,
)
from sentinel_app.native_paths import NativeAppPaths

HUB_URL = f"http://127.0.0.1:{DEFAULT_PORT}"
"""The main app's web listener, where the radio hub (and Air's ADS-B config) answer."""

STUB_PCM_PORT = 7370
"""The stub's PCM port, as compose sets it (`PCM_PORT`), clear of the hub's 7355/7357/7358."""

CREDENTIALS_FOLDER = "credentials"
HTTP_CREDENTIALS_FILE = "http-credentials.json"
ADSB_JSON_FOLDER = "data"
"""`JSON_DIR`'s last part. The decoder serves `JSON_DIR`'s *parent*, so the file is at `/data/aircraft.json`:
`JSON_DIR` must sit in a folder of its own, never directly in the temporary folder."""


@dataclass(frozen=True)
class DecoderProgram:
    """One decoder kind: its entrypoint in the checkout and what it reads at startup."""

    entrypoint: str
    """Relative to the checkout."""
    has_credential: bool
    """It registers with the hub and posts events, so it needs `credentials/<kind>-decoder/`."""
    tuning_variables: Mapping[str, str]
    """`sentinel.env` name -> the name the entrypoint reads (the same, except ADS-B's `SENTINEL_ADSB_*`)."""


DECODER_PROGRAMS: dict[str, DecoderProgram] = {
    "voice": DecoderProgram("decoder/entrypoint.py", True, {"DSD_EXTRA_ARGS": "DSD_EXTRA_ARGS"}),
    "aprs": DecoderProgram("decoder/aprs/entrypoint.py", True, {"APRS_EXTRA_ARGS": "APRS_EXTRA_ARGS"}),
    "ais": DecoderProgram("decoder/ais/entrypoint.py", True, {"AIS_EXTRA_ARGS": "AIS_EXTRA_ARGS"}),
    "adsb": DecoderProgram(
        "decoder/adsb/entrypoint.py",
        False,
        {
            # sentinel.env keeps ADS-B's own SENTINEL_ADSB_* names; readsb's entrypoint reads the bare ones.
            "SENTINEL_ADSB_RTL_TCP_HOST": "RTL_TCP_HOST",
            "SENTINEL_ADSB_RTL_TCP_PORT": "RTL_TCP_PORT",
            "SENTINEL_ADSB_SDR_MANAGER_API": "SDR_MANAGER_API_BASE",
            "READSB_EXTRA_ARGS": "READSB_EXTRA_ARGS",
        },
    ),
    "stub": DecoderProgram(
        "decoder/stub/entrypoint.py",
        True,
        {name: name for name in ("STUB_CHANNELS_HZ", "REPORT_SECONDS", "POLL_SECONDS")},
    ),
}
"""Every decoder kind `sentinel run decoder` accepts; the same kinds as `service_units.layout.DECODER_KINDS`."""

APRS_PACKET_PARENT = "services/sections/land/backend/sentinel_land"
"""The folder holding the shared `aprs_packet` package, which the APRS entrypoint imports by that bare name
(the image copies it to `/app/aprs_packet/`). Nothing in it shadows a standard-library module."""


class UnknownDecoderError(ValueError):
    """`sentinel run decoder` was given a kind it does not know."""


def decoder_program(kind: str) -> DecoderProgram:
    """The program for `kind`.

    Raises:
        UnknownDecoderError: not a decoder kind.
    """
    try:
        return DECODER_PROGRAMS[kind]
    except KeyError:
        raise UnknownDecoderError(f"unknown decoder kind {kind!r}; expected one of {tuple(DECODER_PROGRAMS)}") from None


def decoder_credentials_file(paths: NativeAppPaths, kind: str) -> Path:
    """`<data>/credentials/<kind>-decoder/http-credentials.json`, as `backend.scripts.native_credentials` writes it."""
    return paths.data_directory / CREDENTIALS_FOLDER / f"{kind}-decoder" / HTTP_CREDENTIALS_FILE


def fixed_decoder_environment(
    kind: str, paths: NativeAppPaths, checkout: Path, adsb_json_directory: Path | None = None
) -> dict[str, str]:
    """The values `kind` always runs with natively, whatever `sentinel.env` says.

    Raises:
        UnknownDecoderError: not a decoder kind.
        ValueError: the ADS-B decoder without its JSON folder.
    """
    program = decoder_program(kind)
    environment = {"PYTHONUNBUFFERED": "1"}
    if kind == "adsb":
        if adsb_json_directory is None:
            raise ValueError("the ADS-B decoder needs a folder to write aircraft.json in")
        environment |= {
            "CONFIG_URL": f"{HUB_URL}/api/sdr/adsb/config",
            "JSON_DIR": str(adsb_json_directory),
            "HTTP_HOST": ADSB_DECODER_HOST,
            "HTTP_PORT": str(ADSB_DECODER_PORT),
        }
    else:
        environment["SENTINEL_GATEWAY_URL"] = HUB_URL
    if program.has_credential:
        environment["DECODER_CREDENTIALS_FILE"] = str(decoder_credentials_file(paths, kind))
    if kind in ("aprs", "ais"):
        environment["DIREWOLF_CONFIG"] = str(checkout / "decoder" / kind / "direwolf.conf")
    if kind == "aprs":
        environment["PYTHONPATH"] = str(checkout / APRS_PACKET_PARENT)
    if kind == "stub":
        environment["PCM_PORT"] = str(STUB_PCM_PORT)
    return environment


def decoder_environment(
    kind: str,
    paths: NativeAppPaths,
    checkout: Path,
    env_values: Mapping[str, str],
    inherited: Mapping[str, str],
    adsb_json_directory: Path | None = None,
) -> dict[str, str]:
    """The whole environment `kind` runs with: its tuning variables from `sentinel.env` (`env_values`), the fixed
    values on top, then the real environment (`inherited`), which wins.

    Raises:
        UnknownDecoderError: not a decoder kind.
        ValueError: the ADS-B decoder without its JSON folder.
    """
    program = decoder_program(kind)
    tuning = {
        target: env_values[source]
        for source, target in program.tuning_variables.items()
        if env_values.get(source, "").strip()
    }
    return {**tuning, **fixed_decoder_environment(kind, paths, checkout, adsb_json_directory), **inherited}


def make_adsb_json_directory() -> Path:
    """A new private folder for `aircraft.json`: `<temp>/sentinel-adsb-XXXX/data`.

    In the temporary folder because the decoder may write nowhere else (its
    systemd unit has no writable path, and `PrivateTmp` gives it its own
    `/tmp`, removed when it stops). `mkdtemp` makes it 0700 with a name no
    other user can guess, so nothing can plant a link there first.
    """
    json_directory = Path(tempfile.mkdtemp(prefix="sentinel-adsb-")) / ADSB_JSON_FOLDER
    json_directory.mkdir()
    return json_directory


Exec = Callable[[str, list[str], Mapping[str, str]], object]


def run_decoder(
    kind: str,
    paths: NativeAppPaths,
    checkout: Path | None = None,
    inherited: Mapping[str, str] = os.environ,
    execute: Exec = os.execve,
) -> None:
    """Replace this process with `kind`'s entrypoint, run by this Python with the decoder's environment.

    `exec`, not a child: the entrypoint becomes the process systemd or launchd
    supervises, so it gets SIGTERM itself and stops its own Direwolf, dsd-fme
    or readsb pipeline, as it does as PID 1 in its container.

    Raises:
        UnknownDecoderError: not a decoder kind.
    """
    program = decoder_program(kind)
    checkout = checkout or find_checkout()
    json_directory = make_adsb_json_directory() if kind == "adsb" else None
    environment = decoder_environment(
        kind, paths, checkout, read_env_file(paths.env_file), inherited, adsb_json_directory=json_directory
    )
    entrypoint = str(checkout / program.entrypoint)
    execute(sys.executable, [sys.executable, "-u", entrypoint], environment)
