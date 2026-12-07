"""The systemd units of a native Sentinel on Linux (ADR 0009).

- `sentinel.target`: wanted by `multi-user.target`; every service below is
  `WantedBy=` it and `PartOf=` it, so `systemctl restart sentinel.target`
  restarts the lot and enabling a unit is what switches it on.
- `sentinel-app.service`: the main app, as the `sentinel` user, writing only
  to the data folder.
- `sentinel-sdr-manager-local.service`: SDR Manager local, which needs the USB
  bus (`plugdev`, `char-usb_device`) and udev's netlink socket for hotplug.
  It is not tied to the app, so dongles keep streaming while the app restarts.
- `sentinel-decoder@.service`: one template for every decoder
  (`sentinel-decoder@aprs`), each opt-in. A decoder parses untrusted radio
  traffic with third-party C code, so it may only talk to this machine
  (`IPAddressAllow=localhost`) and writes nowhere.
- `sentinel-decoder@adsb.service.d/sdr-hosts-on-lan.conf`: the one exception.
  The ADS-B decoder reads IQ straight from an SDR Manager's rtl_tcp port, which
  may be on another machine on the LAN, so it may also reach private addresses
  (never the internet).

The text is deterministic: the golden tests compare it byte for byte.
"""

from __future__ import annotations

from collections.abc import Sequence
from pathlib import Path

from sentinel_app.service_units.layout import (
    APP_PROCESS,
    DECODER_PROCESS,
    SDR_MANAGER_LOCAL_PROCESS,
    ServiceLayout,
    run_arguments,
)

SYSTEMD_UNIT_DIRECTORY = Path("/etc/systemd/system")
"""Where `systemd_units` files go: the local administrator's units, above any package's."""

TARGET_UNIT = "sentinel.target"
APP_UNIT = "sentinel-app.service"
SDR_MANAGER_LOCAL_UNIT = "sentinel-sdr-manager-local.service"
DECODER_TEMPLATE_UNIT = "sentinel-decoder@.service"
ADSB_LAN_DROP_IN = "sentinel-decoder@adsb.service.d/sdr-hosts-on-lan.conf"

RESTART_DELAY_S = 5
"""Long enough that a crash at start can't spin the CPU; short enough to come back quickly."""

APP_STOP_TIMEOUT_S = 30
"""The app's shutdown wakes every module and stops a running `pmtiles extract`; give it time before SIGKILL."""

SYSTEM_SEARCH_PATH = ("/usr/local/bin", "/usr/bin", "/bin")

PRIVATE_LAN_ADDRESSES = (
    "10.0.0.0/8",
    "172.16.0.0/12",
    "192.168.0.0/16",
    "link-local",
    "fc00::/7",
)
"""RFC 1918 and IPv6 unique-local ranges plus link-local: an SDR host on the LAN, nothing beyond it."""

FILE_HEADER = (
    "# Written by `sentinel install`, which rewrites it on every install and update.\n"
    "# Put local changes in a drop-in (`systemctl edit <unit>`), not here.\n"
)

Directive = tuple[str, str]
Section = tuple[str, Sequence[Directive]]

# Applied to every service. Each process listens on unprivileged ports and
# needs no capability, so it gets none. MemoryDenyWriteExecute is left out:
# Python extension modules that build code at run time (ctypes callbacks,
# cffi) would crash under it.
COMMON_HARDENING: tuple[Directive, ...] = (
    ("NoNewPrivileges", "yes"),
    ("CapabilityBoundingSet", ""),
    ("AmbientCapabilities", ""),
    # The whole file system is read-only except each unit's ReadWritePaths.
    ("ProtectSystem", "strict"),
    # Read-only, not hidden: the checkout may live in a home folder.
    ("ProtectHome", "read-only"),
    ("PrivateTmp", "yes"),
    ("ProtectProc", "invisible"),
    ("ProtectKernelTunables", "yes"),
    ("ProtectKernelModules", "yes"),
    ("ProtectKernelLogs", "yes"),
    ("ProtectControlGroups", "yes"),
    ("ProtectClock", "yes"),
    ("ProtectHostname", "yes"),
    ("RestrictNamespaces", "yes"),
    ("RestrictRealtime", "yes"),
    ("RestrictSUIDSGID", "yes"),
    ("LockPersonality", "yes"),
    ("SystemCallArchitectures", "native"),
    ("UMask", "0027"),
)

INTERNET_ADDRESS_FAMILIES = "AF_UNIX AF_INET AF_INET6"


def escape_value(value: str) -> str:
    """`value` as one systemd word: `%` doubled (no specifier expands), quoted if it holds a space or quote.

    Raises:
        ValueError: `value` holds a line break, which would start a new directive.
    """
    if "\n" in value or "\r" in value:
        raise ValueError(f"a unit value cannot hold a line break: {value!r}")
    escaped = value.replace("%", "%%")
    if any(character in escaped for character in " \t\"'\\"):
        return '"' + escaped.replace("\\", "\\\\").replace('"', '\\"') + '"'
    return escaped


def render_unit(sections: Sequence[Section]) -> str:
    """The unit file text: the header, then each `[Section]` with its `Key=value` lines."""
    blocks = [
        "\n".join([f"[{name}]", *(f"{key}={value}" for key, value in directives)]) for name, directives in sections
    ]
    return FILE_HEADER + "\n" + "\n\n".join(blocks) + "\n"


def _command_line(layout: ServiceLayout, arguments: Sequence[str]) -> str:
    """`ExecStart`'s value: the escaped `sentinel` path then `arguments`, which are already systemd words."""
    return " ".join([escape_value(str(layout.sentinel_executable)), *arguments])


def _environment(layout: ServiceLayout) -> list[Directive]:
    """Where the data and config are, passed explicitly so a moved data folder is still found,
    and a search path with the checkout's own decoder builds first."""
    search_path = ":".join([str(layout.native_binaries), *SYSTEM_SEARCH_PATH])
    variables = {
        "SENTINEL_DATA_DIRECTORY": str(layout.paths.data_directory),
        "SENTINEL_ENV_FILE": str(layout.paths.env_file),
        "PATH": search_path,
    }
    return [("Environment", escape_value(f"{name}={value}")) for name, value in variables.items()]


def _service_section(
    layout: ServiceLayout,
    command: str,
    extra_directives: Sequence[Directive],
) -> Section:
    directives: list[Directive] = [
        ("Type", "exec"),
        ("User", layout.user),
        ("Group", layout.group),
        *_environment(layout),
        ("WorkingDirectory", escape_value(str(layout.paths.data_directory))),
        ("ExecStart", command),
        ("Restart", "always"),
        ("RestartSec", str(RESTART_DELAY_S)),
        *extra_directives,
        *COMMON_HARDENING,
    ]
    return ("Service", directives)


def _unit_section(description: str, after: str) -> Section:
    return (
        "Unit",
        [("Description", description), ("PartOf", TARGET_UNIT), ("After", after)],
    )


INSTALL_INTO_TARGET: Section = ("Install", [("WantedBy", TARGET_UNIT)])


def target_unit() -> str:
    """`sentinel.target`: started at boot, and the handle that starts or stops every enabled process."""
    return render_unit(
        [
            ("Unit", [("Description", "Sentinel"), ("After", "network.target")]),
            ("Install", [("WantedBy", "multi-user.target")]),
        ]
    )


def app_unit(layout: ServiceLayout) -> str:
    """`sentinel-app.service`: the main app, writing only to the data folder and seeing no devices."""
    return render_unit(
        [
            _unit_section("Sentinel main app", "network.target"),
            _service_section(
                layout,
                _command_line(layout, run_arguments(APP_PROCESS)),
                [
                    ("TimeoutStopSec", str(APP_STOP_TIMEOUT_S)),
                    ("ReadWritePaths", escape_value(str(layout.paths.data_directory))),
                    ("PrivateDevices", "yes"),
                    ("RestrictAddressFamilies", INTERNET_ADDRESS_FAMILIES),
                ],
            ),
            INSTALL_INTO_TARGET,
        ]
    )


def sdr_manager_local_unit(layout: ServiceLayout) -> str:
    """`sentinel-sdr-manager-local.service`: USB dongles through `plugdev`, writing only its own folder."""
    return render_unit(
        [
            _unit_section("Sentinel SDR Manager (this machine's dongles)", "network.target"),
            _service_section(
                layout,
                _command_line(layout, run_arguments(SDR_MANAGER_LOCAL_PROCESS)),
                [
                    ("SupplementaryGroups", "plugdev"),
                    ("ReadWritePaths", escape_value(str(layout.sdr_manager_local_data_directory))),
                    # Only USB devices: the dongles, also after one is replugged.
                    ("DevicePolicy", "closed"),
                    ("DeviceAllow", "char-usb_device rw"),
                    # AF_NETLINK: udev's hotplug events, so a replugged dongle is seen.
                    ("RestrictAddressFamilies", f"{INTERNET_ADDRESS_FAMILIES} AF_NETLINK"),
                ],
            ),
            INSTALL_INTO_TARGET,
        ]
    )


def decoder_template_unit(layout: ServiceLayout) -> str:
    """`sentinel-decoder@.service`: one decoder per instance name, limited to this machine and writing nowhere."""
    return render_unit(
        [
            # After the app: a decoder registers with the hub inside it (and
            # retries, so this only saves a few failed attempts at boot).
            _unit_section("Sentinel %i decoder", APP_UNIT),
            _service_section(
                layout,
                # `%i` is the instance (the decoder kind); `sentinel run`
                # refuses a kind it does not know.
                _command_line(layout, ("run", DECODER_PROCESS, "%i")),
                [
                    ("PrivateDevices", "yes"),
                    ("IPAddressDeny", "any"),
                    ("IPAddressAllow", "localhost"),
                    ("RestrictAddressFamilies", INTERNET_ADDRESS_FAMILIES),
                ],
            ),
            INSTALL_INTO_TARGET,
        ]
    )


def adsb_lan_drop_in() -> str:
    """The ADS-B decoder's drop-in: IPAddressAllow adds to the template's, so it may also reach the LAN."""
    return render_unit([("Service", [("IPAddressAllow", " ".join(PRIVATE_LAN_ADDRESSES))])])


def systemd_units(layout: ServiceLayout) -> dict[str, str]:
    """Every file to put in `/etc/systemd/system/`, keyed by its path there."""
    return {
        TARGET_UNIT: target_unit(),
        APP_UNIT: app_unit(layout),
        SDR_MANAGER_LOCAL_UNIT: sdr_manager_local_unit(layout),
        DECODER_TEMPLATE_UNIT: decoder_template_unit(layout),
        ADSB_LAN_DROP_IN: adsb_lan_drop_in(),
    }


def decoder_instance_unit(decoder_kind: str) -> str:
    """The name to enable for one decoder, e.g. `sentinel-decoder@aprs.service`.

    Raises:
        ValueError: an unknown decoder kind.
    """
    run_arguments(DECODER_PROCESS, decoder_kind)
    return DECODER_TEMPLATE_UNIT.replace("@", f"@{decoder_kind}")
