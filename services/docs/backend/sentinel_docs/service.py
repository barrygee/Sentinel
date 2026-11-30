"""The in-app getting-started guide as its own service: `uvicorn sentinel_docs.service:app`.

Serves the getting-started guides (`docs/getting-started/`) to the shell's
`/docs/…` page over `/api/documentation/`. No database and no settings of its
own: it only registers with core, so the gateway routes its prefix to it and
the shell offers GETTING STARTED. Optional — leave it out with `--scale docs=0`
and the app runs without the guide.
"""

from __future__ import annotations

from backend.platform.sdk import create_service

from sentinel_docs import router as docs
from sentinel_docs.module import manifest

app = create_service(manifest=manifest, routers=[docs.router], lifecycles=[])
