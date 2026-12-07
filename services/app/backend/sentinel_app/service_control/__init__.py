"""Loading and driving a native Sentinel's processes through the OS service manager (ADR 0009).

`service_units` writes the files; this package installs them and runs the
service manager for `sentinel install`, `uninstall`, `start`, `stop`,
`restart`, `status` and `logs`:

- `commands`: running `systemctl`, `launchctl`, `journalctl` and `tail`,
  replaceable in tests;
- `control`: the `ServiceControl` interface and the one for this OS;
- `systemd_control` (Linux) and `launchd_control` (macOS);
- `installation`: the folders, `sentinel.env`, the credentials and their owner;
- `data_removal`: what `uninstall` deletes unless `--keep-data`.
"""
