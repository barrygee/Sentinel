"""Preview tiles for Settings › Offline Maps, read live from the planet build.

A fresh install has no map tiles, so the map an operator chooses their first
download area on would show nothing but the bundled world outline. Choosing an
area needs the internet anyway (the download does), so while the settings map
is open its basemap is read straight from the same Protomaps planet build a
download is cut from (`basemap_source`): full detail — roads, state and county
lines, place names — drawn by the same styles as the real map.

The Python `pmtiles` package has no remote reader, so this is a small one: the
header and root directory come from one Range request for the archive's first
16 KiB (the PMTiles spec keeps both inside it), leaf directories are fetched
on demand and kept in a bounded LRU, and each tile is one more Range request.
Every fetch goes through `source_probe.fetch_range`, which follows only https
redirects and never reads more than it asked for.

Offline, or with no build found, a tile resolves to None (the endpoint answers
204, an empty tile) rather than an error, and after a failed fetch no request
goes out for `_FAILURE_BACKOFF_S`, so a map left open without internet
doesn't send a request for every tile it shows. The bundled world outline
underneath is then all the map has, as before.

Only this settings map uses these tiles; every other map reads the downloaded
areas alone, so Sentinel stays off grid everywhere else.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections import OrderedDict

import httpx
from backend.services.offline_map import basemap_source, source_probe
from backend.services.offline_map.tile_tier_resolver import (
    COMPRESSION_ENCODINGS,
    TILE_TYPE_CONTENT_TYPES,
    ResolvedTile,
)
from pmtiles.tile import deserialize_directory, deserialize_header, find_tile, zxy_to_tileid

logger = logging.getLogger(__name__)

# The PMTiles spec puts the 127-byte header and the root directory in the
# archive's first 16 KiB, so one request fetches both.
_HEADER_AND_ROOT_BYTES = 16_384
_HEADER_BYTES = 127
_FETCH_TIMEOUT_S = 10.0
# After a failed fetch (offline, or the build host down), serve empty tiles
# without trying again for this long.
_FAILURE_BACKOFF_S = 30.0
_LEAF_CACHE_MAX_ENTRIES = 256
# PMTiles directories are at most four levels deep.
_MAX_DIRECTORY_DEPTH = 4


class _RemoteArchive:
    """One remote planet build: its parsed header and root directory, and an
    LRU of the leaf directories fetched so far."""

    def __init__(self, url: str, header: dict, root_directory: list) -> None:
        self.url = url
        self.content_type = TILE_TYPE_CONTENT_TYPES.get(header["tile_type"], "application/octet-stream")
        self.content_encoding = COMPRESSION_ENCODINGS[header["tile_compression"]]
        self.min_zoom: int = header["min_zoom"]
        self.max_zoom: int = header["max_zoom"]
        self._tile_data_offset: int = header["tile_data_offset"]
        self._leaf_directory_offset: int = header["leaf_directory_offset"]
        self._root_directory = root_directory
        self._leaf_cache: OrderedDict[tuple[int, int], list] = OrderedDict()

    @classmethod
    async def open(cls, client: httpx.AsyncClient, url: str) -> _RemoteArchive | None:
        """Read and parse the archive's header and root directory, or None if
        they can't be fetched or the archive isn't one this code can serve."""
        # A small archive ends before 16 KiB, so a shorter answer is fine as
        # long as it holds the header and the whole root directory.
        start = await source_probe.fetch_range(client, url, 0, _HEADER_AND_ROOT_BYTES, allow_short=True)
        if start is None or len(start) < _HEADER_BYTES:
            return None
        header = deserialize_header(start[:_HEADER_BYTES])
        if header["tile_compression"] not in COMPRESSION_ENCODINGS:
            logger.warning("Preview source %s has an unsupported tile compression", url)
            return None
        root_end = header["root_offset"] + header["root_length"]
        if root_end > len(start):
            logger.warning("Preview source %s has its root directory outside its first 16 KiB", url)
            return None
        root_directory = deserialize_directory(start[header["root_offset"] : root_end])
        return cls(url, header, root_directory)

    async def _leaf_directory(self, client: httpx.AsyncClient, offset: int, length: int) -> list | None:
        cache_key = (offset, length)
        cached = self._leaf_cache.get(cache_key)
        if cached is not None:
            self._leaf_cache.move_to_end(cache_key)
            return cached
        raw = await source_probe.fetch_range(client, self.url, offset, length)
        if raw is None:
            return None
        directory = deserialize_directory(raw)
        self._leaf_cache[cache_key] = directory
        if len(self._leaf_cache) > _LEAF_CACHE_MAX_ENTRIES:
            self._leaf_cache.popitem(last=False)
        return directory

    async def get_tile(self, client: httpx.AsyncClient, zoom: int, tile_x: int, tile_y: int) -> bytes | None:
        """The tile's stored bytes, or None when the archive has no such tile."""
        if not (self.min_zoom <= zoom <= self.max_zoom):
            return None
        tile_id = zxy_to_tileid(zoom, tile_x, tile_y)
        directory: list | None = self._root_directory
        for _directory_depth in range(_MAX_DIRECTORY_DEPTH):
            if directory is None:
                return None
            entry = find_tile(directory, tile_id)
            if entry is None:
                return None
            if entry.run_length == 0:
                directory = await self._leaf_directory(client, self._leaf_directory_offset + entry.offset, entry.length)
                continue
            return await source_probe.fetch_range(client, self.url, self._tile_data_offset + entry.offset, entry.length)
        return None


class PreviewSource:
    """Serves preview tiles from whichever planet build `basemap_source`
    currently resolves to, reopening the archive when that address changes."""

    def __init__(self) -> None:
        self._client: httpx.AsyncClient | None = None
        self._archive: _RemoteArchive | None = None
        self._open_lock = asyncio.Lock()
        # Monotonic time of the last failed fetch, for the backoff.
        self._failed_at: float | None = None

    def _http_client(self) -> httpx.AsyncClient:
        # One pooled client, so a map's burst of tile requests reuses connections.
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=_FETCH_TIMEOUT_S, follow_redirects=False)
        return self._client

    def _backing_off(self) -> bool:
        return self._failed_at is not None and time.monotonic() - self._failed_at < _FAILURE_BACKOFF_S

    async def _current_archive(self) -> _RemoteArchive | None:
        url = await basemap_source.resolve_basemap_source_url()
        if url is None:
            return None
        if self._archive is not None and self._archive.url == url:
            return self._archive
        async with self._open_lock:
            # Another request may have opened it while this one waited.
            if self._archive is None or self._archive.url != url:
                self._archive = await _RemoteArchive.open(self._http_client(), url)
        return self._archive

    async def get_tile(self, zoom: int, tile_x: int, tile_y: int) -> ResolvedTile | None:
        """The preview tile, or None for an empty tile: none in the build, no
        build found, the internet unreachable, or backing off after a failure.
        Never raises."""
        if self._backing_off():
            return None
        try:
            archive = await self._current_archive()
            if archive is None:
                self._failed_at = time.monotonic()
                return None
            data = await archive.get_tile(self._http_client(), zoom, tile_x, tile_y)
        except (httpx.HTTPError, ValueError, OSError) as error:
            logger.info("Preview tile %s/%s/%s unavailable: %s", zoom, tile_x, tile_y, error)
            self._failed_at = time.monotonic()
            return None
        self._failed_at = None
        if data is None:
            return None
        return ResolvedTile(data=data, content_type=archive.content_type, content_encoding=archive.content_encoding)

    async def close(self) -> None:
        """Close the pooled HTTP client (at shutdown)."""
        if self._client is not None:
            await self._client.aclose()
            self._client = None


preview_source = PreviewSource()
