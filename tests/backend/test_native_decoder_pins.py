"""The native install's pins match the Dockerfiles' (temporary).

`scripts/install/decoders/pins.env` pins what the native install builds:
librtlsdr, Direwolf, go-pmtiles, mbelib, dsd-fme and readsb, and the uv that
install.sh uses. While Docker is still supported, the
Dockerfiles build the same things from their own ARGs, and the two must not
drift: a Docker install and a native one should run the same tested code.
These tests fail when one side moves without the other. The same goes for the
Python packages: the backend's `decoders` dependency group pins what the APRS
and AIS images `pip install`.

Temporary: they go in task 6.1 of the no-Docker plan, with the Dockerfiles.
"""

from __future__ import annotations

import re
import tomllib
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
PINS_FILE = REPO_ROOT / "scripts/install/decoders/pins.env"
SDR_MANAGER_LOCAL_DOCKERFILE = REPO_ROOT / "services/sdr-manager-local/Dockerfile"
AIS_DECODER_DOCKERFILE = REPO_ROOT / "decoder/ais/Dockerfile"
BACKEND_DOCKERFILE = REPO_ROOT / "backend/Dockerfile"
VOICE_DECODER_DOCKERFILE = REPO_ROOT / "decoder/Dockerfile"
ADSB_DECODER_DOCKERFILE = REPO_ROOT / "decoder/adsb/Dockerfile"

PIN_LINE = re.compile(r"^(?P<key>[A-Z][A-Z0-9_]*)=(?P<value>[A-Za-z0-9._:/-]+)$")
SHA256_HEX = re.compile(r"^[0-9a-f]{64}$")

# The git-pinned components: (pins.env prefix, the Dockerfile that builds it).
# Each has <prefix>_REPOSITORY and <prefix>_COMMIT in pins.env, and the
# Dockerfile has `ARG <prefix>_COMMIT=<sha>` and fetches it from the same URL.
GIT_PINNED_COMPONENTS = [
    pytest.param("LIBRTLSDR", SDR_MANAGER_LOCAL_DOCKERFILE, id="librtlsdr"),
    pytest.param("MBELIB", VOICE_DECODER_DOCKERFILE, id="mbelib"),
    pytest.param("DSDFME", VOICE_DECODER_DOCKERFILE, id="dsd-fme"),
    pytest.param("READSB", ADSB_DECODER_DOCKERFILE, id="readsb"),
]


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
            "UV_VERSION",
            "UV_LINUX_X86_64_SHA256",
            "UV_LINUX_ARM64_SHA256",
            "UV_DARWIN_ARM64_SHA256",
            "LIBRTLSDR_REPOSITORY",
            "LIBRTLSDR_COMMIT",
            "DIREWOLF_VERSION",
            "DIREWOLF_SOURCE_SHA256",
            "PMTILES_VERSION",
            "PMTILES_LINUX_X86_64_SHA256",
            "PMTILES_LINUX_ARM64_SHA256",
            "PMTILES_DARWIN_ARM64_SHA256",
            "MBELIB_REPOSITORY",
            "MBELIB_COMMIT",
            "DSDFME_REPOSITORY",
            "DSDFME_COMMIT",
            "READSB_REPOSITORY",
            "READSB_COMMIT",
        }

    @pytest.mark.parametrize(("pin_prefix", "dockerfile_path"), GIT_PINNED_COMPONENTS)
    def test_git_components_are_pinned_to_a_full_commit(
        self, pins: dict[str, str], pin_prefix: str, dockerfile_path: Path
    ) -> None:
        # A branch name or short SHA would let the build drift or fail to fetch.
        assert re.fullmatch(r"[0-9a-f]{40}", pins[f"{pin_prefix}_COMMIT"])

    @pytest.mark.parametrize(("pin_prefix", "dockerfile_path"), GIT_PINNED_COMPONENTS)
    def test_git_repositories_are_https_github_urls(
        self, pins: dict[str, str], pin_prefix: str, dockerfile_path: Path
    ) -> None:
        assert re.fullmatch(
            r"https://github\.com/[\w.-]+/[\w.-]+\.git",
            pins[f"{pin_prefix}_REPOSITORY"],
        )

    @pytest.mark.parametrize(
        "digest_key",
        [
            "UV_LINUX_X86_64_SHA256",
            "UV_LINUX_ARM64_SHA256",
            "UV_DARWIN_ARM64_SHA256",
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
    @pytest.mark.parametrize(("pin_prefix", "dockerfile_path"), GIT_PINNED_COMPONENTS)
    def test_git_commit_matches_the_dockerfile(
        self, pins: dict[str, str], pin_prefix: str, dockerfile_path: Path
    ) -> None:
        commit_key = f"{pin_prefix}_COMMIT"
        assert pins[commit_key] == dockerfile_arg_default(
            dockerfile_path.read_text(), commit_key
        )

    @pytest.mark.parametrize(("pin_prefix", "dockerfile_path"), GIT_PINNED_COMPONENTS)
    def test_git_repository_matches_the_dockerfile(
        self, pins: dict[str, str], pin_prefix: str, dockerfile_path: Path
    ) -> None:
        # The Dockerfile fetches `${<prefix>_COMMIT}` from a literal URL; it must
        # be the same repository, or the same SHA could name different code.
        repository = pins[f"{pin_prefix}_REPOSITORY"]
        assert (
            f'fetch -q --depth 1 {repository} "${{{pin_prefix}_COMMIT}}"'
            in dockerfile_path.read_text()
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

    def test_uv_version_matches_the_backend_image(self, pins: dict[str, str]) -> None:
        # install.sh syncs the backend with the uv the image builds it with.
        assert f"COPY --from=ghcr.io/astral-sh/uv:{pins['UV_VERSION']} " in (
            BACKEND_DOCKERFILE.read_text()
        )


BACKEND_PYPROJECT = REPO_ROOT / "backend/pyproject.toml"
APRS_DECODER_DOCKERFILE = REPO_ROOT / "decoder/aprs/Dockerfile"


def dockerfile_pip_pins(dockerfile_text: str) -> dict[str, str]:
    """The `name==version` pins a Dockerfile's `pip install` lines install."""
    return dict(
        re.findall(r"pip install [^\n]*?([A-Za-z0-9_.-]+)==([\w.]+)", dockerfile_text)
    )


def decoders_group_pins() -> dict[str, str]:
    """The `decoders` dependency group of backend/pyproject.toml, as name -> exact version."""
    group = tomllib.loads(BACKEND_PYPROJECT.read_text())["dependency-groups"][
        "decoders"
    ]
    pins: dict[str, str] = {}
    for requirement in group:
        name, separator, version = requirement.partition("==")
        assert separator, f"decoders group entry {requirement!r} is not pinned exactly"
        pins[name] = version
    return pins


class TestDecodersGroupMatchesDockerfiles:
    """The Python packages a native decoder runs with (`sentinel run decoder`) are the images' versions."""

    def test_reads_a_pip_pin(self) -> None:
        assert dockerfile_pip_pins(
            "RUN python3 -m venv /opt/venv \\\n    && /opt/venv/bin/pip install --no-cache-dir pyais==3.2.3\n"
        ) == {"pyais": "3.2.3"}

    def test_the_group_holds_exactly_the_decoder_images_pins(self) -> None:
        image_pins = {
            **dockerfile_pip_pins(APRS_DECODER_DOCKERFILE.read_text()),
            **dockerfile_pip_pins(AIS_DECODER_DOCKERFILE.read_text()),
        }

        assert image_pins == {"aprslib": "0.7.2", "pyais": "3.2.3"}
        assert decoders_group_pins() == image_pins
