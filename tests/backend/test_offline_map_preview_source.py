"""Tests for backend.services.offline_map.preview_source: the remote PMTiles
reader behind the Offline Maps area map's live preview tiles.

No real network: every archive is real PMTiles bytes (written by the
``pmtiles`` package, or assembled from its own serialisers when a leaf
directory is needed) served from memory through an ``httpx.MockTransport``
that honours Range requests the way a CDN does.
"""

from __future__ import annotations

import gzip
import re

import httpx
import pytest
from pmtiles.tile import (
    Compression,
    Entry,
    TileType,
    serialize_directory,
    serialize_header,
    zxy_to_tileid,
)

from backend.services.offline_map import basemap_source, preview_source
from tests.backend.offline_map_test_helpers import write_test_pmtiles_archive

SOURCE_URL = "https://build.example.test/20261218.pmtiles"
_RANGE = re.compile(r"bytes=(\d+)-(\d+)")


class RangeServer:
    """Serves one archive's bytes by Range request, counting every request so
    tests can prove what was (and wasn't) fetched."""

    def __init__(self, archive: bytes) -> None:
        self.archive = archive
        self.requests: list[str] = []
        self.fail_with: Exception | None = None

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request.headers.get("range", ""))
        if self.fail_with is not None:
            raise self.fail_with
        match = _RANGE.fullmatch(request.headers["range"])
        assert match, "every preview fetch must be a Range request"
        start, end = int(match.group(1)), int(match.group(2))
        return httpx.Response(206, content=self.archive[start : end + 1])


def _install(
    monkeypatch, server: RangeServer, url: str | None = SOURCE_URL
) -> preview_source.PreviewSource:
    """A fresh PreviewSource whose HTTP client talks to `server` and whose
    planet build address resolves to `url`."""

    async def resolve() -> str | None:
        return url

    monkeypatch.setattr(basemap_source, "resolve_basemap_source_url", resolve)
    source = preview_source.PreviewSource()
    source._client = httpx.AsyncClient(
        transport=httpx.MockTransport(server.handler), follow_redirects=False
    )
    return source


def _archive_bytes(
    tmp_path, tiles: dict[tuple[int, int, int], bytes], **kwargs
) -> bytes:
    path = tmp_path / "planet.pmtiles"
    write_test_pmtiles_archive(path, tiles, **kwargs)
    return path.read_bytes()


def _header(**overrides) -> dict:
    header = {
        "version": 3,
        "root_offset": 127,
        "root_length": 0,
        "metadata_offset": 0,
        "metadata_length": 0,
        "leaf_directory_offset": 0,
        "leaf_directory_length": 0,
        "tile_data_offset": 0,
        "tile_data_length": 0,
        "addressed_tiles_count": 1,
        "tile_entries_count": 1,
        "tile_contents_count": 1,
        "clustered": True,
        "internal_compression": Compression.GZIP,
        "tile_compression": Compression.GZIP,
        "tile_type": TileType.MVT,
        "min_zoom": 0,
        "max_zoom": 14,
        "min_lon_e7": -1800000000,
        "min_lat_e7": -850000000,
        "max_lon_e7": 1800000000,
        "max_lat_e7": 850000000,
        "center_zoom": 0,
        "center_lon_e7": 0,
        "center_lat_e7": 0,
    }
    header.update(overrides)
    return header


def _archive_with_leaf(tile: tuple[int, int, int], data: bytes) -> bytes:
    """Header + a root directory whose one entry points at a leaf directory,
    which in turn points at the tile — the two-level layout planet builds use."""
    tile_id = zxy_to_tileid(*tile)
    leaf = serialize_directory([Entry(tile_id, 0, len(data), 1)])
    root = serialize_directory([Entry(tile_id, 0, len(leaf), 0)])
    root_offset = 127
    leaf_offset = root_offset + len(root)
    data_offset = leaf_offset + len(leaf)
    header = _header(
        root_length=len(root),
        leaf_directory_offset=leaf_offset,
        leaf_directory_length=len(leaf),
        tile_data_offset=data_offset,
        tile_data_length=len(data),
    )
    return serialize_header(header) + root + leaf + data


def _archive_with_two_leaves(
    first: tuple[int, int, int], second: tuple[int, int, int]
) -> bytes:
    """Like `_archive_with_leaf`, but each tile sits in its own leaf directory."""
    first_id, second_id = sorted((zxy_to_tileid(*first), zxy_to_tileid(*second)))
    first_data, second_data = gzip.compress(b"first"), gzip.compress(b"second")
    first_leaf = serialize_directory([Entry(first_id, 0, len(first_data), 1)])
    second_leaf = serialize_directory(
        [Entry(second_id, len(first_data), len(second_data), 1)]
    )
    root = serialize_directory(
        [
            Entry(first_id, 0, len(first_leaf), 0),
            Entry(second_id, len(first_leaf), len(second_leaf), 0),
        ]
    )
    leaf_offset = 127 + len(root)
    data_offset = leaf_offset + len(first_leaf) + len(second_leaf)
    header = _header(
        root_length=len(root),
        leaf_directory_offset=leaf_offset,
        leaf_directory_length=len(first_leaf) + len(second_leaf),
        tile_data_offset=data_offset,
        tile_data_length=len(first_data) + len(second_data),
    )
    return (
        serialize_header(header)
        + root
        + first_leaf
        + second_leaf
        + first_data
        + second_data
    )


class TestGetTile:
    async def test_serves_a_tile_from_the_root_directory_with_its_type_and_encoding(
        self, tmp_path, monkeypatch
    ):
        server = RangeServer(
            _archive_bytes(tmp_path, {(3, 4, 2): b"roads-and-counties"})
        )
        source = _install(monkeypatch, server)

        resolved = await source.get_tile(3, 4, 2)

        assert resolved is not None
        assert gzip.decompress(resolved.data) == b"roads-and-counties"
        assert resolved.content_type == "application/x-protobuf"
        assert resolved.content_encoding == "gzip"
        # The first request reads the header and root directory in one go.
        assert (
            server.requests[0] == f"bytes=0-{preview_source._HEADER_AND_ROOT_BYTES - 1}"
        )

    async def test_reuses_the_opened_archive_for_later_tiles(
        self, tmp_path, monkeypatch
    ):
        server = RangeServer(
            _archive_bytes(tmp_path, {(1, 0, 0): b"a", (1, 1, 1): b"b"})
        )
        source = _install(monkeypatch, server)

        await source.get_tile(1, 0, 0)
        await source.get_tile(1, 1, 1)

        header_reads = [
            header for header in server.requests if header.startswith("bytes=0-")
        ]
        assert len(header_reads) == 1
        assert len(server.requests) == 3

    async def test_reopens_the_archive_when_the_build_address_changes(
        self, tmp_path, monkeypatch
    ):
        server = RangeServer(_archive_bytes(tmp_path, {(0, 0, 0): b"world"}))
        source = _install(monkeypatch, server)
        await source.get_tile(0, 0, 0)

        async def resolve_newer() -> str:
            return "https://build.example.test/20261219.pmtiles"

        monkeypatch.setattr(basemap_source, "resolve_basemap_source_url", resolve_newer)
        await source.get_tile(0, 0, 0)

        assert source._archive is not None
        assert source._archive.url == "https://build.example.test/20261219.pmtiles"
        assert sum(header.startswith("bytes=0-") for header in server.requests) == 2

    async def test_a_tile_the_archive_lacks_is_none(self, tmp_path, monkeypatch):
        server = RangeServer(_archive_bytes(tmp_path, {(2, 1, 1): b"only-this"}))
        source = _install(monkeypatch, server)

        assert await source.get_tile(2, 3, 3) is None
        # Missing tiles are not failures: the next request still goes out.
        assert source._failed_at is None

    async def test_a_zoom_outside_the_archive_range_is_none_without_a_tile_fetch(
        self, tmp_path, monkeypatch
    ):
        server = RangeServer(_archive_bytes(tmp_path, {(2, 1, 1): b"z2"}))
        source = _install(monkeypatch, server)

        assert await source.get_tile(5, 1, 1) is None
        assert len(server.requests) == 1  # the header read only

    async def test_follows_a_leaf_directory_and_caches_it(self, monkeypatch):
        server = RangeServer(
            _archive_with_leaf((6, 31, 20), gzip.compress(b"leaf-tile"))
        )
        source = _install(monkeypatch, server)

        first = await source.get_tile(6, 31, 20)
        requests_after_first = len(server.requests)
        second = await source.get_tile(6, 31, 20)

        assert first is not None and second is not None
        assert gzip.decompress(first.data) == b"leaf-tile"
        # header+root, leaf, tile — then only the tile again: the leaf is cached.
        assert requests_after_first == 3
        assert len(server.requests) == 4

    async def test_evicts_the_least_recently_used_leaf_directory_past_the_cache_limit(
        self, monkeypatch
    ):
        server = RangeServer(_archive_with_two_leaves((6, 31, 20), (6, 40, 30)))
        source = _install(monkeypatch, server)
        monkeypatch.setattr(preview_source, "_LEAF_CACHE_MAX_ENTRIES", 1)

        await source.get_tile(6, 31, 20)  # header+root, leaf A, tile
        await source.get_tile(6, 40, 30)  # leaf B (evicts A), tile
        requests_before = len(server.requests)
        await source.get_tile(6, 31, 20)  # leaf A again, tile

        assert len(server.requests) - requests_before == 2
        assert source._archive is not None
        assert len(source._archive._leaf_cache) == 1

    async def test_an_unreadable_leaf_directory_gives_none(self, monkeypatch):
        archive_bytes = _archive_with_leaf((6, 31, 20), gzip.compress(b"leaf-tile"))
        server = RangeServer(archive_bytes)
        source = _install(monkeypatch, server)
        await source.get_tile(0, 0, 0)  # open the archive
        source._archive._leaf_cache.clear()
        # Truncate the served bytes so the leaf's Range comes back short.
        server.archive = archive_bytes[: source._archive._leaf_directory_offset]

        assert await source.get_tile(6, 31, 20) is None

    async def test_no_build_found_gives_none_and_backs_off(self, monkeypatch):
        server = RangeServer(b"")
        source = _install(monkeypatch, server, url=None)

        assert await source.get_tile(0, 0, 0) is None
        assert source._failed_at is not None
        assert server.requests == []

    async def test_a_network_error_gives_none_and_skips_requests_while_backing_off(
        self, tmp_path, monkeypatch
    ):
        server = RangeServer(_archive_bytes(tmp_path, {(0, 0, 0): b"world"}))
        server.fail_with = httpx.ConnectError("offline")
        source = _install(monkeypatch, server)

        assert await source.get_tile(0, 0, 0) is None
        requests_after_failure = len(server.requests)
        assert await source.get_tile(0, 0, 0) is None
        assert len(server.requests) == requests_after_failure

    async def test_tries_again_once_the_backoff_has_passed(self, tmp_path, monkeypatch):
        server = RangeServer(_archive_bytes(tmp_path, {(0, 0, 0): b"world"}))
        server.fail_with = httpx.ConnectError("offline")
        source = _install(monkeypatch, server)
        await source.get_tile(0, 0, 0)

        server.fail_with = None
        source._failed_at -= preview_source._FAILURE_BACKOFF_S + 1

        resolved = await source.get_tile(0, 0, 0)
        assert resolved is not None
        assert source._failed_at is None

    async def test_an_archive_that_cannot_be_opened_gives_none(self, monkeypatch):
        server = RangeServer(b"too short to hold a header")
        source = _install(monkeypatch, server)

        assert await source.get_tile(0, 0, 0) is None
        assert source._archive is None

    async def test_refuses_an_archive_with_an_unknown_tile_compression(
        self, monkeypatch
    ):
        archive = serialize_header(
            _header(tile_compression=Compression.UNKNOWN)
        ) + bytes(20_000)
        source = _install(monkeypatch, RangeServer(archive))

        assert await source.get_tile(0, 0, 0) is None
        assert source._archive is None

    async def test_refuses_an_archive_whose_root_directory_is_past_the_first_16_kib(
        self, monkeypatch
    ):
        archive = serialize_header(_header(root_offset=20_000, root_length=50)) + bytes(
            30_000
        )
        source = _install(monkeypatch, RangeServer(archive))

        assert await source.get_tile(0, 0, 0) is None
        assert source._archive is None

    async def test_an_uncompressed_archive_has_no_content_encoding(
        self, tmp_path, monkeypatch
    ):
        server = RangeServer(
            _archive_bytes(
                tmp_path, {(0, 0, 0): b"plain"}, compression=Compression.NONE
            )
        )
        source = _install(monkeypatch, server)

        resolved = await source.get_tile(0, 0, 0)
        assert resolved is not None
        assert resolved.data == b"plain"
        assert resolved.content_encoding is None


class TestClient:
    async def test_creates_one_pooled_client_and_closes_it(self):
        source = preview_source.PreviewSource()
        client = source._http_client()
        assert source._http_client() is client

        await source.close()

        assert client.is_closed
        assert source._client is None

    async def test_close_without_a_client_is_harmless(self):
        source = preview_source.PreviewSource()
        await source.close()
        assert source._client is None


@pytest.fixture(autouse=True)
async def close_module_singleton():
    """The module-level singleton keeps a pooled client; never let it leak
    across tests' event loops."""
    yield
    await preview_source.preview_source.close()
