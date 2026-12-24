"""Sentinel is off grid only: no third-party feed host may appear in runtime code (ADR 0011).

Scans every tracked or new source file that ships, backend and frontend, for the
hosts Sentinel used to read. Tests, developer scripts, Markdown and the built
bundle (`frontend/spa-dist/`, generated from the scanned source) are left out.

Run with:  uv run --project backend pytest tests/backend/test_no_third_party_feed_hosts.py
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]

# Everything that ships or configures a running Sentinel.
RUNTIME_ROOTS = (
    "backend",
    "decoder",
    "platform",
    "services",
    "frontend/assets",
    "frontend/vue",
    "install.sh",
    "sentinel.env.example",
)
NON_RUNTIME_FOLDERS = frozenset({"tests", "e2e", "scripts", "coverage"})
NON_RUNTIME_FILE_PATTERN = re.compile(r"\.md$|\.(spec|test)\.[a-z]+$")

# Live feeds that were removed. Any mention counts, even a bare host in a
# comment, because some of them (APRS-IS) were never written as a URL.
REMOVED_FEED_HOSTS = (
    "adsb.lol",
    "adsb.fi",
    "airplanes.live",
    "openwaters.io",
    "aisstream.io",
    "aprs2.net",
    "aprs-is.net",
    "openfreemap.org",
)

# Hosts still used, but only when the operator presses a button, and the only
# files that may name them.
CELESTRAK_HOST = "celestrak.org"
CELESTRAK_FILES = frozenset({"services/sections/space/frontend/src/settings/tleCategories.ts"})
REPEATER_REGISTER_HOST = "ukrepeater.net"
REPEATER_REGISTER_FILES = frozenset(
    {
        "backend/config.py",
        "services/sections/comms/backend/sentinel_comms/services/repeaters.py",
    }
)


def _mention_pattern(host: str) -> re.Pattern[str]:
    """Match `host`, or any subdomain of it, anywhere in the text."""
    return re.compile(rf"(?<![\w-]){re.escape(host)}(?![\w-])", re.IGNORECASE)


def _address_pattern(host: str) -> re.Pattern[str]:
    """Match `host` only where code could connect to it: in a URL, or as a whole quoted host name.

    The register is credited by name in the UI ("ukrepeater.net (RSGB ETCC)"),
    and naming a source isn't a request to it.
    """
    subdomains_and_host = rf"(?:[\w-]+\.)*{re.escape(host)}"
    return re.compile(
        rf"//{subdomains_and_host}(?![\w-])|([\"'`]){subdomains_and_host}(?::\d+)?(?:/[^\"'`]*)?\1", re.IGNORECASE
    )


def _is_runtime_file(relative_path: str) -> bool:
    folders = Path(relative_path).parts[:-1]
    return NON_RUNTIME_FOLDERS.isdisjoint(folders) and not NON_RUNTIME_FILE_PATTERN.search(relative_path)


@pytest.fixture(scope="module")
def runtime_sources() -> dict[str, str]:
    """Every runtime file's text by repo-relative path, including files not committed yet."""
    listing = subprocess.run(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", *RUNTIME_ROOTS],
        cwd=REPO_ROOT,
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    return {
        relative_path: (REPO_ROOT / relative_path).read_text(encoding="utf-8", errors="ignore")
        for relative_path in listing.split("\0")
        # A file deleted but not yet committed is still listed.
        if relative_path and _is_runtime_file(relative_path) and (REPO_ROOT / relative_path).is_file()
    }


def _files_matching(sources: dict[str, str], pattern: re.Pattern[str]) -> set[str]:
    return {relative_path for relative_path, text in sources.items() if pattern.search(text)}


def test_the_scan_reads_backend_and_frontend_source(runtime_sources):
    """A wrong root or filter would leave nothing to scan and pass every check below."""
    expected_files = CELESTRAK_FILES | REPEATER_REGISTER_FILES | {"backend/platform/outbound_http.py"}
    assert expected_files <= runtime_sources.keys()
    for root in RUNTIME_ROOTS:
        assert any(path == root or path.startswith(f"{root}/") for path in runtime_sources), root


@pytest.mark.parametrize("host", REMOVED_FEED_HOSTS)
def test_removed_feed_host_is_absent(runtime_sources, host):
    assert _files_matching(runtime_sources, _mention_pattern(host)) == set()


def test_celestrak_is_named_only_in_the_built_in_tle_urls(runtime_sources):
    assert _files_matching(runtime_sources, _mention_pattern(CELESTRAK_HOST)) == CELESTRAK_FILES


def test_repeater_register_is_addressed_only_by_the_manual_update(runtime_sources):
    files_with_address = _files_matching(runtime_sources, _address_pattern(REPEATER_REGISTER_HOST))
    assert files_with_address <= REPEATER_REGISTER_FILES
    # The configured address must be seen, or the pattern has stopped matching.
    assert "backend/config.py" in files_with_address


@pytest.mark.parametrize(
    "text",
    ["https://api.adsb.lol/v2", "host = 'adsb.lol'", "wss://ADSB.LOL", "# data from adsb.lol."],
)
def test_mention_pattern_finds_a_host_however_it_is_written(text):
    assert _mention_pattern("adsb.lol").search(text)


@pytest.mark.parametrize("text", ["notadsb.lol", "adsb.lollipop", "adsb-lol", "adsbXlol"])
def test_mention_pattern_ignores_other_names(text):
    assert not _mention_pattern("adsb.lol").search(text)


@pytest.mark.parametrize(
    "text",
    [
        "https://ukrepeater.net/csvcreate8.php",
        "http://www.ukrepeater.net",
        "host = 'ukrepeater.net'",
        '"www.ukrepeater.net:443"',
        "`ukrepeater.net/csvcreate8.php`",
    ],
)
def test_address_pattern_finds_a_connectable_address(text):
    assert _address_pattern("ukrepeater.net").search(text)


@pytest.mark.parametrize(
    "text",
    [
        "'ukrepeater.net (RSGB ETCC)'",
        "# the register at ukrepeater.net",
        "'Downloads from ukrepeater.net once'",
        "https://notukrepeater.net/",
    ],
)
def test_address_pattern_ignores_credits_and_prose(text):
    assert not _address_pattern("ukrepeater.net").search(text)


@pytest.mark.parametrize(
    ("relative_path", "is_runtime"),
    [
        ("backend/config.py", True),
        ("services/docs/backend/sentinel_docs/app.py", True),
        ("backend/scripts/refresh_repeaters.py", False),
        ("services/sections/air/backend/tests/test_routers_air.py", False),
        ("services/sections/space/frontend/src/settings/SpaceTleUrlControl.spec.ts", False),
        ("frontend/vue/e2e/air.spec.ts", False),
        ("platform/web/shell-api/README.md", False),
    ],
)
def test_only_shipped_files_are_scanned(relative_path, is_runtime):
    assert _is_runtime_file(relative_path) is is_runtime
