"""`sentinel decoders list | enable KIND | disable KIND` (ADR 0009, plan task 2.8b).

`install` enables no decoder: each needs its programs built (scripts/install/
decoders/) and a dongle to listen with, so the operator adds the ones they use.
An enabled decoder starts, stops and restarts with the rest and shows in
`sentinel status`.
"""

from __future__ import annotations

import sys

from sentinel_app.decoder_tools import TOOL_FIXES, missing_decoder_tools
from sentinel_app.service_commands import EXIT_OK, CommandContext, require_installed, require_root
from sentinel_app.service_units.layout import DECODER_KINDS, ServiceLayout


def list_decoders(context: CommandContext) -> int:
    """One line per decoder kind, marked when enabled."""
    require_installed(context)
    enabled = set(context.control.enabled_decoder_kinds())
    for kind in DECODER_KINDS:
        print(f"{'●' if kind in enabled else '○'} {kind:<6}  {'enabled' if kind in enabled else 'not enabled'}")
    return EXIT_OK


def enable_decoder(context: CommandContext, decoder_kind: str, start: bool) -> int:
    """Make `decoder_kind` start with the rest, and now unless `start` is off; warns about missing programs."""
    require_root(context, "decoders enable")
    require_installed(context)
    # Only launchd reads the layout (to write the agent); macOS ignores the account names.
    layout = ServiceLayout(context.checkout, context.paths)
    for written_file in context.control.enable_decoder(layout, decoder_kind, start):
        print(f"wrote {written_file}")
    for tool in missing_decoder_tools([decoder_kind], context.find_program).get(decoder_kind, []):
        print(f"warning: {decoder_kind} needs {tool}, which isn't built yet: {TOOL_FIXES[tool]}", file=sys.stderr)
    state = "is starting" if start else "starts with the rest at the next `sentinel start`"
    print(f"The {decoder_kind} decoder {state}; `sentinel status` shows it.")
    return EXIT_OK


def disable_decoder(context: CommandContext, decoder_kind: str) -> int:
    """Stop `decoder_kind` and keep it from starting again."""
    require_root(context, "decoders disable")
    require_installed(context)
    for removed_file in context.control.disable_decoder(decoder_kind):
        print(f"removed {removed_file}")
    print(f"The {decoder_kind} decoder is stopped and no longer starts with the rest.")
    return EXIT_OK
