"""Core's static surface: map assets, the built shell, section remotes and the SPA fallback.

Mounted by `create_core_app()` (`backend/core/app.py`) after every API route,
because Starlette matches in registration order and the catch-all must come
last. Every built file has to live under one of these mounts: anything else at
the site root falls through to `index.html` and fails as a module script with a
text/html MIME error.
"""

from __future__ import annotations

import os
from collections.abc import Collection
from pathlib import Path

from backend.core import spa_csp
from backend.core.app_sections import SPA_DIR
from backend.platform.remote_files import (
    NEVER_CACHE_CONTROL,
    HashedAssetsStaticFiles,
    RemotesStaticFiles,
)
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.responses import Response
from starlette.types import Scope

FRONTEND_ASSETS_DIR = SPA_DIR.parent / "assets"

# Keep a copy, but ask whether it is still current before each use; an
# unchanged file costs an empty 304.
REVALIDATE_CACHE_CONTROL = "no-cache"


class MapAssetsStaticFiles(StaticFiles):
    """Serves `/assets/…`, having browsers recheck the JSON files (the map styles).

    Their names never change, and without a rule a browser guesses a lifetime
    from Last-Modified: hours, for a style last changed days ago. After an
    upgrade it would go on drawing the old map, even through a hard reload,
    since the map fetches its style after the page has loaded.
    """

    def file_response(
        self,
        full_path: os.PathLike[str] | str,
        stat_result: os.stat_result,
        scope: Scope,
        status_code: int = 200,
    ) -> Response:
        response = super().file_response(full_path, stat_result, scope, status_code)
        if Path(full_path).suffix == ".json":
            response.headers["Cache-Control"] = REVALIDATE_CACHE_CONTROL
        return response


def mount_spa(app: FastAPI, *, serve_section_remotes: bool, withheld_section_remotes: Collection[str] = ()) -> None:
    """Mount the static trees and the SPA catch-all on `app`.

    Without `serve_section_remotes`, `/remotes/**` is a 404: each section serves
    its own remote from its container, so the shell can only ever load it from
    the service that actually serves its API. The native main app serves them,
    except `withheld_section_remotes`: the sections it doesn't run.
    """
    _add_favicon(app)
    # Map tiles, PMTiles archives, sprites, fonts, favicons.
    app.mount("/assets", MapAssetsStaticFiles(directory=str(FRONTEND_ASSETS_DIR)), name="assets")
    _mount_shell_bundle(app)
    if serve_section_remotes:
        # Mounted even before the remotes are built (check_dir=False), so a rebuild
        # is served without a restart — and a missing remote file is a 404, never
        # the SPA's index.html, which the shell would otherwise run as a remote entry.
        app.mount(
            "/remotes",
            RemotesStaticFiles(
                directory=str(SPA_DIR / "remotes"),
                check_dir=False,
                withheld_remote_ids=withheld_section_remotes,
            ),
            name="remotes",
        )
    else:
        _refuse_section_remotes(app)
    _add_spa_fallback(app, SPA_DIR / "index.html")


def _refuse_section_remotes(app: FastAPI) -> None:
    # Before the catch-all, which would otherwise answer with index.html.
    @app.api_route("/remotes/{remote_path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    async def section_remote_not_here(remote_path: str):
        raise HTTPException(status_code=404)


def _add_favicon(app: FastAPI) -> None:
    @app.get("/favicon.ico")
    async def favicon_ico():
        return FileResponse(FRONTEND_ASSETS_DIR / "favicon.ico", media_type="image/x-icon")


def _mount_shell_bundle(app: FastAPI) -> None:
    # Vite builds into assetsDir='spa-assets', so the hashed bundle never
    # clashes with the map-tile /assets mount.
    fonts_dir = SPA_DIR / "fonts"
    if fonts_dir.exists():
        app.mount("/fonts", StaticFiles(directory=str(fonts_dir)), name="fonts")
    if SPA_DIR.exists():
        # Every file here is content-hashed, so it is served as immutable.
        app.mount(
            "/spa-assets",
            HashedAssetsStaticFiles(directory=str(SPA_DIR / "spa-assets")),
            name="spa-assets",
        )


def _add_spa_fallback(app: FastAPI, index: Path) -> None:
    # Any path no API route or mount matched gets index.html, so vue-router
    # can handle client-side routes.
    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if index.exists():
            # The SPA entry must never be cached: it references hash-named
            # JS/CSS assets, so a stale index.html keeps pointing at an old
            # bundle after a rebuild. The hashed assets stay immutably cacheable.
            return FileResponse(
                index,
                media_type="text/html",
                headers={
                    "Cache-Control": NEVER_CACHE_CONTROL,
                    # Pins where the shell (and every section remote it loads)
                    # may run scripts from; see backend/core/spa_csp.py.
                    "Content-Security-Policy": spa_csp.policy_for_index(index),
                },
            )
        return JSONResponse(
            {"detail": "SPA not built. Run: cd frontend/vue && npm run build"},
            status_code=503,
        )
