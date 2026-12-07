"""The main app's composer: core plus the sections, radio hub, docs and sdr-manager-remote, in one process.

`components` names the parts and picks which of them run; `composition`
gathers the chosen parts' lifecycles, manifests and routers and builds the app.
Only this package imports every section; import-linter keeps `backend` and
every section from importing it.
"""
