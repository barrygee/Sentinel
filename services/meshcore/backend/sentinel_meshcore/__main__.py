"""``python -m sentinel_meshcore``: run the MeshCore live map on its own."""

from __future__ import annotations

import sys

import uvicorn

from sentinel_meshcore.standalone import StandaloneSettings, create_standalone_app, load_meshcore_config


def main() -> int:
    """Start the standalone app; exit 2 with a message when its sources file is unusable."""
    settings = StandaloneSettings()
    try:
        config = load_meshcore_config(settings.config_file)
    except ValueError as exc:
        print(f"MeshCore live map: {exc}", file=sys.stderr)
        return 2
    uvicorn.run(create_standalone_app(config, settings.database_file), host=settings.host, port=settings.port)
    return 0


if __name__ == "__main__":
    sys.exit(main())
