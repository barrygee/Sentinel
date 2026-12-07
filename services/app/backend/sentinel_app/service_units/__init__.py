"""Service-manager files for a native Sentinel (ADR 0009): systemd units on Linux, LaunchAgents on macOS.

The OS keeps each process running: the main app, SDR Manager local (USB) and
every enabled decoder, restarting any that dies. This package only *writes*
those files from a `ServiceLayout`; loading them (`systemctl`, `launchctl`)
belongs to `sentinel install` / `start` / `stop`.

- `layout`: where the checkout, data and config are, which processes exist and
  the command each runs (`sentinel run <process>`).
- `systemd`: `sentinel.target`, `sentinel-app.service`,
  `sentinel-sdr-manager-local.service` and the `sentinel-decoder@.service`
  template, hardened.
- `launchd`: one LaunchAgent per process, the general form of
  `sentinel_sdr_manager_local.launch_agent`.
- `unit_files`: writes a rendered set into a folder.
"""
