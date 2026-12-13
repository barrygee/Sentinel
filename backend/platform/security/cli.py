"""Operator commands for the request guard.

Run as `sentinel guard …` (`sentinel_app.guard_command`), with the main app's
settings, or directly:

    python -m backend.platform.security.cli check-policy
    python -m backend.platform.security.cli routes backend.main:app

Bans live in the main app's memory, out of this process's reach:
`sentinel restart` lifts them.
"""

from __future__ import annotations

import argparse
import importlib
import json
import sys
from typing import Any

from backend.config import settings
from backend.platform.security.access import AccessRules
from backend.platform.security.config_builder import build_security_config
from backend.platform.security.policy import load_policy, policy_path
from backend.platform.security.route_inventory import iter_routes


def check_policy(profiles: list[str]) -> int:
    """Validate the policy file and build each profile's guard config; 0 when all are valid."""
    policy = load_policy()
    print(f"policy: {policy_path()}")
    for profile_name in profiles or sorted(policy.profiles):
        profile = policy.profile_settings(profile_name)
        # Built only to validate it: fastapi-guard raises on a value it refuses.
        build_security_config(profile, service_name=profile_name)
        rules = AccessRules(policy, profile_name)
        print(
            f"  {profile_name}: {len(rules.rules)} route rules, "
            f"{profile.rate_limit.requests}/{profile.rate_limit.window_seconds}s per address, "
            f"{profile.middleware} middleware"
        )
    print("ok")
    return 0


def list_routes(app_reference: str, profile_name: str, as_json: bool) -> int:
    """Print each route of `module:attribute` with its rule; 1 if any is unclassified."""
    module_name, _, attribute = app_reference.partition(":")
    app = getattr(importlib.import_module(module_name), attribute or "app")
    rules = AccessRules(load_policy(), profile_name)
    rows: list[dict[str, Any]] = []
    for entry in iter_routes(app.routes):
        rule = rules.explicit_rule_for(entry.method, entry.path)
        rows.append(
            {
                "method": entry.method,
                "path": entry.path,
                "endpoint": entry.endpoint_name,
                "access": list(rule.rule.access) if rule else None,
                "group": rule.rule.group if rule else None,
            }
        )
    if as_json:
        print(json.dumps(rows, indent=2))
    else:
        for row in rows:
            access = ", ".join(row["access"]) if row["access"] else "UNCLASSIFIED"
            print(f"{row['method']:9} {row['path']:62} {access:28} {row['group'] or ''}")
    unclassified = [row for row in rows if row["access"] is None]
    if unclassified:
        print(f"{len(unclassified)} route(s) have no rule", file=sys.stderr)
        return 1
    return 0


DEFAULT_PROG = "python -m backend.platform.security.cli"


def main(arguments: list[str] | None = None, prog: str = DEFAULT_PROG) -> int:
    """Parse `arguments` (default: the command line) and run one command; `prog` names the command in its help
    (`sentinel guard` runs it too)."""
    parser = argparse.ArgumentParser(prog=prog, description=__doc__.split("\n")[0])
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check-policy", help="validate the policy file and every (or the named) profile")
    check.add_argument("profiles", nargs="*")
    routes = commands.add_parser("routes", help="list an app's routes with their rule (exit 1 if any is unclassified)")
    routes.add_argument("app", help="module:attribute, e.g. backend.main:app")
    routes.add_argument("--profile", default=settings.guard_profile)
    routes.add_argument("--json", action="store_true")
    parsed = parser.parse_args(arguments)

    if parsed.command == "check-policy":
        return check_policy(parsed.profiles)
    return list_routes(parsed.app, parsed.profile, parsed.json)


if __name__ == "__main__":
    sys.exit(main())
