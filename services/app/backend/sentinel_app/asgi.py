"""The native main app's ASGI target: `sentinel_app.asgi:app`.

Builds core plus the components `SENTINEL_MODE` and `SENTINEL_COMPONENTS`
choose. Import it only after `sentinel_app.launcher.prepare_process` has set
the environment: importing it reads the settings.
"""

import logging

# Before anything logs, so import-time messages use the same format (as backend/main.py).
logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")

from backend.config import settings  # noqa: E402 - logging first

from sentinel_app.components import components_from_settings  # noqa: E402
from sentinel_app.composition import create_sentinel_app  # noqa: E402

app = create_sentinel_app(components_from_settings(settings))
