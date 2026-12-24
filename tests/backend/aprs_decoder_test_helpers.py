"""Loading the aprs-decoder's entrypoint outside its image, for the decoder tests.

In the image the entrypoint imports the shared packet parser as
``aprs_packet.parser`` (copied in from ``sentinel_comms/aprs_packet``). Here the
tests give it a fake ``aprslib`` to steer, so the parser it imports must be a
private copy bound to that fake, not the ``sentinel_comms`` copy the backend
loaded with the real aprslib.
"""

from __future__ import annotations

import importlib.util
import sys
import types
from pathlib import Path

PARSER_PATH = (
    Path(__file__).resolve().parents[2]
    / "services"
    / "sections"
    / "comms"
    / "backend"
    / "sentinel_comms"
    / "aprs_packet"
    / "parser.py"
)


def aprs_packet_modules(fake_aprslib: types.ModuleType) -> dict[str, types.ModuleType]:
    """``sys.modules`` entries that make ``aprs_packet.parser`` a copy bound to ``fake_aprslib``.

    Patch them in (with ``patch.dict(sys.modules, …)``, alongside the fake
    aprslib) while the entrypoint is executed.
    """
    package = types.ModuleType("aprs_packet")
    package.__path__ = []  # marks it as a package
    previous = sys.modules.get("aprslib")
    sys.modules["aprslib"] = fake_aprslib
    try:
        spec = importlib.util.spec_from_file_location("aprs_packet.parser", PARSER_PATH)
        assert spec is not None and spec.loader is not None
        parser = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(parser)
    finally:
        if previous is None:
            sys.modules.pop("aprslib", None)
        else:
            sys.modules["aprslib"] = previous
    package.parser = parser  # type: ignore[attr-defined]
    return {"aprs_packet": package, "aprs_packet.parser": parser}
