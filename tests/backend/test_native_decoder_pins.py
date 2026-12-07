"""The native install's pins match the Dockerfiles' (temporary).

`scripts/install/decoders/pins.env` pins what the native install builds:
librtlsdr, Direwolf and go-pmtiles. While Docker is still supported, the
Dockerfiles build the same things from their own ARGs, and the two must not
drift: a Docker install and a native one should run the same tested code.
These tests fail when one side moves without the other.

Temporary: they go in task 6.1 of the no-Docker plan, with the Dockerfiles.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
PINS_FILE = REPO_ROOT / "scripts/install/decoders/pins.env"
SDR_MANAGER_LOCAL_DOCKERFILE = REPO_ROOT / "services/sdr-manager-local/Dockerfile"
AIS_DECODER_DOCKERFILE = REPO_ROOT / "decoder/ais/Dockerfile"
BACKEND_DOCKERFILE = REPO_ROOT / "backend/Dockerfile"

PIN_LINE = re.compile(r"^(?P<key>[A-Z][A-Z0-9_]*)=(?P<value>[A-Za-z0-9._:/-]+)$")
SHA256_HEX = re.compile(r"^[0-9a-f]{64}$")


def read_pins(pins_text: str) -> dict[str, str]:
    """Parse pins.env into a dict.

    Every line that is not blank or a comment must be a bare KEY=value with no
    quotes, spaces or shell expansions, because the build scripts `source` the
    file: anything a shell would interpret differently from this parser fails
    here instead of building something else.

    Raises:
        ValueError: a line is neither a comment, blank, nor a plain KEY=value,
            or a key appears twice.
    """
    pins: dict[str, str] = {}
    for line_number, line in enumerate(pins_text.splitlines(), start=1):
        if not line.strip() or line.startswith("#"):
            continue
        match = PIN_LINE.match(line)
        if match is None:
            raise ValueError(f"pins.env line {line_number} is not KEY=value: {line!r}")
        if match["key"] in pins:
            raise ValueError(f"pins.env sets {match['key']} twice")
        pins[match["key"]] = match["value"]
    return pins


def dockerfile_arg_default(dockerfile_text: str, arg_name: str) -> str:
    """The default value of `ARG <arg_name>=<value>` in a Dockerfile.

    Raises:
        AssertionError: the ARG is missing or declared with a default more than
            once (two defaults would leave which one wins to stage order).
    """
    defaults = re.findall(
        rf"^ARG {arg_name}=(\S+)$", dockerfile_text, flags=re.MULTILINE
    )
    assert len(defaults) == 1, (
        f"expected one ARG {arg_name}=… default, found {defaults}"
    )
    return defaults[0]


def backend_pmtiles_digests(dockerfile_text: str) -> dict[str, str]:
    """The go-pmtiles SHA-256 for each Docker TARGETARCH in backend/Dockerfile.

    Reads the `case "${TARGETARCH}"` arms, where each arch's archive name is
    followed by its `sha256="…"`.
    """
    arms = re.findall(
        r"(amd64|arm64)\)\s*archive=\"[^\"]+\";\s*\\\s*sha256=\"([0-9a-f]{64})\"",
        dockerfile_text,
    )
    return dict(arms)


@pytest.fixture(scope="module")
def pins() -> dict[str, str]:
    return read_pins(PINS_FILE.read_text())


class TestReadPins:
    """The parser the parity checks rely on must reject what a shell would misread."""

    def test_reads_plain_key_value_lines_and_skips_comments(self) -> None:
        assert read_pins(
            "# a comment\n\nDIREWOLF_VERSION=1.8.1\nURL=https://x.org/a.git\n"
        ) == {
            "DIREWOLF_VERSION": "1.8.1",
            "URL": "https://x.org/a.git",
        }

    @pytest.mark.parametrize(
        "bad_line",
        [
            'DIREWOLF_VERSION="1.8.1"',
            "DIREWOLF_VERSION=1.8.1 # trailing comment",
            "DIREWOLF_VERSION=$OTHER",
            "export DIREWOLF_VERSION=1.8.1",
            "DIREWOLF_VERSION =1.8.1",
            "DIREWOLF_VERSION=",
            "  # indented comment",
        ],
    )
    def test_rejects_lines_a_shell_would_read_differently(self, bad_line: str) -> None:
        with pytest.raises(ValueError, match="not KEY=value"):
            read_pins(bad_line)

    def test_rejects_a_key_set_twice(self) -> None:
        with pytest.raises(ValueError, match="twice"):
            read_pins("PMTILES_VERSION=1.31.2\nPMTILES_VERSION=1.31.3\n")


class TestDockerfileArgDefault:
    def test_returns_the_single_default(self) -> None:
        assert dockerfile_arg_default("FROM x\nARG NAME=value\n", "NAME") == "value"

    def test_fails_when_the_arg_is_missing(self) -> None:
        with pytest.raises(AssertionError, match=r"found \[\]"):
            dockerfile_arg_default("FROM x\nARG OTHER=1\n", "NAME")

    def test_fails_when_the_arg_has_two_defaults(self) -> None:
        with pytest.raises(AssertionError, match="expected one"):
            dockerfile_arg_default("ARG NAME=1\nFROM x\nARG NAME=2\n", "NAME")


class TestPinsFile:
    def test_parses_and_sets_every_pin_the_scripts_use(
        self, pins: dict[str, str]
    ) -> None:
        assert set(pins) == {
            "LIBRTLSDR_REPOSITORY",
            "LIBRTLSDR_COMMIT",
            "DIREWOLF_VERSION",
            "DIREWOLF_SOURCE_SHA256",
            "PMTILES_VERSION",
            "PMTILES_LINUX_X86_64_SHA256",
            "PMTILES_LINUX_ARM64_SHA256",
            "PMTILES_DARWIN_ARM64_SHA256",
        }

    def test_librtlsdr_is_pinned_to_a_full_commit(self, pins: dict[str, str]) -> None:
        assert re.fullmatch(r"[0-9a-f]{40}", pins["LIBRTLSDR_COMMIT"])

    @pytest.mark.parametrize(
        "digest_key",
        [
            "DIREWOLF_SOURCE_SHA256",
            "PMTILES_LINUX_X86_64_SHA256",
            "PMTILES_LINUX_ARM64_SHA256",
            "PMTILES_DARWIN_ARM64_SHA256",
        ],
    )
    def test_digests_are_full_lowercase_sha256(
        self, pins: dict[str, str], digest_key: str
    ) -> None:
        assert SHA256_HEX.fullmatch(pins[digest_key])


class TestPinsMatchDockerfiles:
    def test_librtlsdr_commit_matches_sdr_manager_local(
        self, pins: dict[str, str]
    ) -> None:
        dockerfile = SDR_MANAGER_LOCAL_DOCKERFILE.read_text()
        assert pins["LIBRTLSDR_COMMIT"] == dockerfile_arg_default(
            dockerfile, "LIBRTLSDR_COMMIT"
        )

    def test_librtlsdr_repository_matches_sdr_manager_local(
        self, pins: dict[str, str]
    ) -> None:
        dockerfile = SDR_MANAGER_LOCAL_DOCKERFILE.read_text()
        assert (
            f'fetch -q --depth 1 {pins["LIBRTLSDR_REPOSITORY"]} "${{LIBRTLSDR_COMMIT}}"'
            in dockerfile
        )

    def test_direwolf_version_and_digest_match_the_ais_decoder(
        self, pins: dict[str, str]
    ) -> None:
        dockerfile = AIS_DECODER_DOCKERFILE.read_text()
        assert pins["DIREWOLF_VERSION"] == dockerfile_arg_default(
            dockerfile, "DIREWOLF_VERSION"
        )
        assert pins["DIREWOLF_SOURCE_SHA256"] == dockerfile_arg_default(
            dockerfile, "DIREWOLF_SOURCE_SHA256"
        )

    def test_pmtiles_version_matches_the_backend(self, pins: dict[str, str]) -> None:
        dockerfile = BACKEND_DOCKERFILE.read_text()
        assert pins["PMTILES_VERSION"] == dockerfile_arg_default(
            dockerfile, "PMTILES_VERSION"
        )

    def test_pmtiles_linux_digests_match_the_backend(
        self, pins: dict[str, str]
    ) -> None:
        # Docker names the architectures amd64/arm64; pins.env uses uname's
        # x86_64/arm64, as the install scripts do.
        assert backend_pmtiles_digests(BACKEND_DOCKERFILE.read_text()) == {
            "amd64": pins["PMTILES_LINUX_X86_64_SHA256"],
            "arm64": pins["PMTILES_LINUX_ARM64_SHA256"],
        }
