"""The adapters `sdr-manager-local` uses when it runs as a native Mac process (ADR 0007).

On a Mac, USB discovery reads `ioreg` instead of sysfs, librtlsdr and the rtl
tools come from Homebrew, and there is no hotspot. `container.py` picks these
when `sys.platform == "darwin"`.
"""
