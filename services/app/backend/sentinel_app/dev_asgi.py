"""The ASGI target `sentinel dev` reloads: `sentinel_app.dev_asgi:app`.

The main app (`sentinel_app.asgi`) behind a `FrontDoor` in the DEV role: one
listener on loopback for the browser and local services alike, so every path
is served, with the same body cap and static compression as the real
listeners. Imported in the reloader's worker, after `sentinel dev` has set
the environment.
"""

from backend.core.front_door import FrontDoor, ListenerRole

from sentinel_app.asgi import app as sentinel_app

app = FrontDoor(sentinel_app, ListenerRole.DEV)
