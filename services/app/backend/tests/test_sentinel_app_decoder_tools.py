"""The programs each decoder runs and finding them where the services look (`sentinel_app.decoder_tools`)."""

from __future__ import annotations

import os
import stat
from pathlib import Path

from sentinel_app.decoder_tools import (
    DECODER_TOOLS,
    TOOL_FIXES,
    missing_decoder_tools,
    program_finder,
    service_search_path,
)
from sentinel_app.native_paths import NativeAppPaths
from sentinel_app.service_units.layout import DECODER_KINDS, ServiceLayout


def layout_for(checkout: Path) -> ServiceLayout:
    return ServiceLayout(checkout, NativeAppPaths(Path("/opt/sentinel/sentinel.env"), Path("/opt/sentinel/data"), None))


def make_program(folder: Path, name: str) -> Path:
    folder.mkdir(parents=True, exist_ok=True)
    program = folder / name
    program.write_text("#!/bin/sh\n")
    program.chmod(program.stat().st_mode | stat.S_IXUSR)
    return program


def test_every_decoder_kind_has_a_tool_list_and_every_tool_a_fix() -> None:
    assert set(DECODER_TOOLS) == set(DECODER_KINDS)
    assert {tool for tools in DECODER_TOOLS.values() for tool in tools} == set(TOOL_FIXES)


def test_the_search_path_puts_the_checkouts_builds_before_the_inherited_path() -> None:
    search_path = service_search_path(layout_for(Path("/opt/sentinel")), {"PATH": "/usr/bin:/bin"})

    assert search_path == os.pathsep.join(["/opt/sentinel/.native/bin", "/usr/bin:/bin"])


def test_the_search_path_without_an_inherited_path_is_the_builds_alone() -> None:
    assert service_search_path(layout_for(Path("/opt/sentinel")), {}) == "/opt/sentinel/.native/bin"


def test_the_finder_prefers_the_checkouts_build(tmp_path: Path) -> None:
    built = make_program(tmp_path / "checkout" / ".native" / "bin", "direwolf")
    make_program(tmp_path / "system", "direwolf")

    find = program_finder(layout_for(tmp_path / "checkout"), {"PATH": str(tmp_path / "system")})

    assert find("direwolf") == str(built)
    assert find("readsb") is None


def test_missing_tools_are_listed_per_kind_and_complete_kinds_left_out() -> None:
    present = {"direwolf", "readsb"}

    missing = missing_decoder_tools(
        ["aprs", "adsb", "voice", "stub"], lambda name: f"/bin/{name}" if name in present else None
    )

    assert missing == {"adsb": ["socat"], "voice": ["dsd-fme"]}


def test_an_unknown_kind_needs_nothing() -> None:
    assert missing_decoder_tools(["radio"], lambda name: None) == {}
