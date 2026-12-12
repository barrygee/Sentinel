"""Sentinel's rule for fastapi-guard's bans: never its own processes.

fastapi-guard bans by address through one manager per process
(`ip_ban_manager`). Left alone it would ban Sentinel's own processes, which
share loopback: a ban on one decoder would land on every other one. They are
held by their credentials and the access rules instead, so the bans that
matter — for clients — are unaffected. `ban_ip` refuses an address in
`$loopback`, `$internal_networks` or `$service_hosts`.

`install_ban_rules()` applies it to the manager once per process.
"""

from __future__ import annotations

import ipaddress
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from backend.platform.security.networks import parse_networks
from guard_core.utils import _canonicalize_ip

logger = logging.getLogger("sentinel.guard")

# Sentinel's own processes: this machine, and any network the operator marks internal or as service hosts.
PROTECTED_NETWORK_TOKENS = ("$loopback", "$internal_networks", "$service_hosts")

_INSTALLED_MARKER = "_sentinel_ban_rules"


def is_protected(target: str) -> bool:
    """Whether `target` (an address or CIDR) touches one of Sentinel's own networks.

    Read at call time, so a settings change applies at once. Anything that
    isn't an address or network is not protected (fastapi-guard refuses it).
    """
    # Canonical form turns an IPv4-mapped address (::ffff:a.b.c.d) into a.b.c.d.
    try:
        network = ipaddress.ip_network(_canonicalize_ip(target), strict=False)
    except ValueError:
        return False
    return any(
        network.version == protected.version and network.overlaps(protected)
        for protected in parse_networks(PROTECTED_NETWORK_TOKENS)
    )


def install_ban_rules(manager: Any) -> None:
    """Make `manager` (fastapi-guard's `ip_ban_manager`) follow Sentinel's ban rule.

    Idempotent: the manager is one per process, and an app built twice in a
    process (the tests) must not wrap it twice.
    """
    if getattr(manager, _INSTALLED_MARKER, False):
        return
    original_ban: Callable[..., Awaitable[bool]] = manager.ban_ip

    async def ban_ip(ip: str, duration: int, reason: str = "threshold_exceeded") -> bool:
        if is_protected(ip):
            logger.warning(
                "guard: not banning %s (%s): it is one of Sentinel's own processes, whose address a restart can "
                "give to another; its credential and the access rules still hold it",
                ip,
                reason,
            )
            return False
        return await original_ban(ip, duration, reason)

    manager.ban_ip = ban_ip
    setattr(manager, _INSTALLED_MARKER, True)
