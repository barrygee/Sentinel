#!/usr/bin/env python3
"""APRS decoder sidecar supervisor.

Runs ``direwolf`` (a software TNC) against the Sentinel backend's FM-demodulated
PCM feed, parses each decoded packet with ``aprslib``, and POSTs the results to
the backend so they plot on the Land map and appear in the SDR waterfall panels.

Data flow, mirroring the digital-voice decoder:
  * The backend serves 48 kHz mono s16 PCM over TCP (only while an APRS session is
    active). This supervisor connects to it and **pipes the bytes into Direwolf's
    stdin** (``direwolf … -``), so Direwolf never opens the single-client
    ``rtl_tcp`` connection itself.
  * Direwolf prints each decoded frame in TNC2 monitor format on stdout. We
    extract the packet, forward it raw as a ``log`` event, and additionally parse
    it with aprslib into a structured ``aprs`` event (callsign, lat/lon, …).
  * Both are POSTed to the backend ingest endpoint off the stdout-read path, so a
    burst of packets never backpressures Direwolf.

Uses only the Python standard library plus aprslib.

Where the hub is: config and ingest go to Sentinel's gateway, which routes them
to the radio hub wherever it runs. The PCM feed isn't HTTP, so each config reply
names it (``pcmFeed``: the host the hub is registered under, plus the port).

Environment:
    SENTINEL_GATEWAY_URL        Sentinel's gateway (http://gateway:8080)
    DECODER_CREDENTIALS_FILE    this decoder's own credential (written by the
                                `service-credentials` compose service)
    DIREWOLF_CONFIG             path to the Direwolf config file (see -c, below)
    APRS_EXTRA_ARGS             optional extra direwolf args (space-separated)
"""

from __future__ import annotations

import json
import os
import queue
import re
import shlex
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

import aprslib

# Direwolf REQUIRES a configuration file. Given none in the working directory or
# $HOME it prints "Could not open configuration file" and exits(1) rather than
# falling back to built-in defaults, which left the supervisor respawning it
# every few seconds and decoding nothing. The file ships in the image beside this
# script; override only for local experiments.
_DIREWOLF_CONFIG = "/app/direwolf.conf"

# A Direwolf run shorter than this never got as far as decoding — it died during
# startup (bad/missing config, unopenable audio device) or the PCM feed went away
# immediately. Used to turn a silent respawn loop into a visible error.
_STARTUP_SECONDS = 5.0

# Direwolf prints each decoded frame prefixed with its channel, e.g.
# "[0] M0ABC-9>APU25N,WIDE1-1:!5129.83N/00005.32W>Comment". The prefix also
# carries a subchannel and/or slicer index when the modem runs several of them —
# "[0.2]" for the default "A+" multi-slicer modem, "[0.1.2]" when APRS_EXTRA_ARGS
# selects multiple demodulators as well (e.g. -P ABC+) — so accept any number of
# dot-separated indices. The remainder after the prefix is the TNC2-format packet
# aprslib understands.
_PACKET_LINE = re.compile(r"^\[\d+(?:\.\d+)*\]\s+(.+)$")


def resolve_secret() -> str | None:
    """This decoder's own credential, from ``DECODER_CREDENTIALS_FILE``.

    The one-shot ``service-credentials`` service writes the file before any
    decoder starts (``{"caller", "token"}``); the hub accepts the token for this
    decoder's kind only. None when the variable is unset or the file unreadable.
    """
    path = os.environ.get("DECODER_CREDENTIALS_FILE", "").strip()
    if not path:
        return None
    try:
        with open(path, encoding="utf-8") as credentials_file:
            token = json.load(credentials_file).get("token")
    except (OSError, ValueError, AttributeError):
        return None
    return token if isinstance(token, str) and token else None


# ── packet parsing ──────────────────────────────────────────────────────────────


def extract_packet(line: str) -> str | None:
    """Return the TNC2 packet text from one Direwolf stdout line, or None.

    Only the channel-prefixed frame lines carry a packet; Direwolf's other output
    (audio-level meters, decode diagnostics) is skipped for structured parsing.
    """
    match = _PACKET_LINE.match(line.strip())
    if not match:
        return None
    return match.group(1).strip() or None


def _clean(value: object) -> object | None:
    """Drop empty/blank values so the POSTed event stays small and tidy."""
    if value is None:
        return None
    if isinstance(value, str) and not value.strip():
        return None
    return value


# An APRS item report: ")" + a 3-9 character name ended by "!" (live) or "_"
# (killed), then a position exactly as a "!" position report carries it.
# aprslib 0.7.2 rejects items as an unsupported format, so they are rewritten
# into a position report for aprslib and the name put back afterwards.
_ITEM_REPORT = re.compile(r"^\)([^!_]{3,9})([!_])(.+)$")

# A telemetry data report: "T#" + sequence, five analogue values, then eight
# digital bits. aprslib 0.7.2 rejects these too ("T" is unsupported), so they
# are parsed here. The sequence is a number or "MIC"; analogue values may be
# decimals (APRS 1.2 allows them); missing trailing fields are allowed.
_TELEMETRY_REPORT = re.compile(r"^T#(\d{1,3}|MIC),?(.*)$")
_TELEMETRY_BITS = re.compile(r"^([01]{8})")

# Telemetry definitions (PARM/UNIT/EQNS/BITS) arrive as messages addressed to
# the telemetry station; aprslib names each list "t" + the definition's name.
_TELEMETRY_DEFINITIONS = {
    "tPARM": "telemetry_names",
    "tUNIT": "telemetry_units",
    "tEQNS": "telemetry_equations",
    "tBITS": "telemetry_bits",
}


def _split_header(packet: str) -> tuple[str, str] | None:
    """Split a TNC2 packet into ``(header, information field)`` at the first colon."""
    header, separator, body = packet.partition(":")
    if not separator or not header or not body:
        return None
    return header, body


def _parse_item_report(packet: str) -> dict | None:
    """Parse an APRS item report (``)NAME!position``), or None if it isn't one."""
    split = _split_header(packet)
    if split is None:
        return None
    header, body = split
    match = _ITEM_REPORT.match(body)
    if not match:
        return None
    name, state, position = match.groups()
    try:
        parsed = aprslib.parse(f"{header}:!{position}")
    except Exception:  # noqa: BLE001 - aprslib raises varied types on bad input
        return None
    parsed.update(
        {"raw": packet, "format": "item", "object_name": name, "alive": state == "!"}
    )
    return parsed


def _parse_telemetry_report(packet: str) -> dict | None:
    """Parse a ``T#`` telemetry data report, or None if it isn't a well-formed one.

    Returns aprslib's packet shape with a ``telemetry`` dict matching the one
    aprslib builds for comment telemetry: ``seq``, ``vals`` (five analogue
    values, None where one wasn't sent) and ``bits`` (eight "0"/"1" characters)
    when the digital byte is present. A report with no readable analogue value
    and no bits carries nothing worth showing, so it is rejected.
    """
    split = _split_header(packet)
    if split is None:
        return None
    header, body = split
    match = _TELEMETRY_REPORT.match(body)
    if not match:
        return None
    sequence, rest = match.groups()
    fields = rest.split(",")
    values: list[float | None] = []
    for field in fields[:5]:
        try:
            values.append(float(field))
        except ValueError:
            values.append(None)
    values.extend([None] * (5 - len(values)))
    bits_match = _TELEMETRY_BITS.match(fields[5]) if len(fields) > 5 else None
    if all(value is None for value in values) and bits_match is None:
        return None
    telemetry: dict = {"seq": sequence, "vals": values}
    if bits_match:
        telemetry["bits"] = bits_match.group(1)
    source, _, _path = header.partition(">")
    return {
        "raw": packet,
        "from": source,
        "format": "telemetry",
        "telemetry": telemetry,
    }


def _parse(packet: str) -> dict | None:
    """aprslib's parse, falling back to the two formats it doesn't support."""
    try:
        return aprslib.parse(packet)
    except Exception:  # noqa: BLE001 - aprslib raises varied types (ParseError/UnknownFormat/…) on bad input
        return _parse_item_report(packet) or _parse_telemetry_report(packet)


def _weather_fields(source: dict) -> dict:
    """The packet's weather report, with the wind moved out of course/speed.

    A weather station's position report carries its wind as the course/speed
    extension ("090/005"), which aprslib reads as course and speed (km/h). A
    weather station isn't moving, so the pair is returned as the wind instead —
    ``wind_direction`` in degrees and ``wind_speed`` in m/s, the units aprslib
    uses for the rest of the report — and the caller drops course and speed.
    Empty when the packet has no weather.
    """
    weather = source.get("weather")
    if not isinstance(weather, dict) or not weather:
        return {}
    weather = dict(weather)
    course = source.get("course")
    speed = source.get("speed")
    if "wind_direction" not in weather and isinstance(course, int | float):
        weather["wind_direction"] = course
    if "wind_speed" not in weather and isinstance(speed, int | float):
        weather["wind_speed"] = round(speed / 3.6, 3)
    return {"weather": weather}


def _object_fields(source: dict) -> dict:
    """Name and live/killed state of an object or item report; empty otherwise."""
    name = source.get("object_name")
    if not isinstance(name, str) or not name.strip():
        return {}
    return {"object_name": name.strip(), "alive": bool(source.get("alive", True))}


def _message_fields(source: dict) -> dict:
    """Addressee, text and ids of a message, bulletin or announcement; empty otherwise.

    aprslib spells the addressee ``addresse``. Telemetry definitions are
    messages too, so their addressee (the station the definitions describe) is
    kept for them as well.
    """
    fields = {
        "addressee": _clean(source.get("addresse")),
        "message_text": _clean(source.get("message_text")),
        "message_id": _clean(source.get("msgNo")),
        "response": _clean(source.get("response")),
        "bulletin_id": _clean(source.get("bid") or source.get("aid")),
        "bulletin_group": _clean(source.get("identifier")),
    }
    return {key: value for key, value in fields.items() if value is not None}


def _telemetry_fields(source: dict) -> dict:
    """Telemetry values and/or definitions the packet carries; empty otherwise."""
    fields: dict = {}
    telemetry = source.get("telemetry")
    if isinstance(telemetry, dict):
        fields["telemetry"] = telemetry
    for aprslib_key, event_key in _TELEMETRY_DEFINITIONS.items():
        if aprslib_key in source:
            fields[event_key] = source[aprslib_key]
    if "tBITS" in source and _clean(source.get("title")) is not None:
        fields["telemetry_title"] = source["title"]
    return fields


def parse_aprs_packet(packet: str) -> dict | None:
    """Parse one TNC2 packet into a structured APRS event dict, or None.

    Returns None when the packet cannot be parsed (malformed, or a frame type
    neither aprslib nor the item/telemetry fallbacks understand) — the raw line
    is still surfaced in the log view, but no structured row is produced.

    Besides a station's position, the event carries whichever of these the
    packet holds, for Land to store: a weather report, an object or item's
    name and state, a message or bulletin, and telemetry values or
    definitions. ``format`` names the packet type. Blank fields are omitted.
    """
    parsed = _parse(packet)
    if parsed is None:
        return None

    # Third-party packets (a digipeater/IGate relaying another station, e.g. MMDVM
    # DMR gateways) carry no top-level position — the real station + fix are nested
    # in `subpacket`. Plot the reported station, not the relay, by reading fields
    # from the subpacket when present.
    subpacket = parsed.get("subpacket")
    source = subpacket if isinstance(subpacket, dict) else parsed

    symbol_table = source.get("symbol_table") or ""
    symbol = source.get("symbol") or ""
    path = source.get("path")
    weather = _weather_fields(source)
    event = {
        "type": "aprs",
        "format": _clean(source.get("format")),
        "from": _clean(source.get("from")),
        "latitude": _clean(source.get("latitude")),
        "longitude": _clean(source.get("longitude")),
        "symbol": _clean(f"{symbol_table}{symbol}"),
        "comment": _clean(source.get("comment")),
        # A weather station's course/speed is its wind (see _weather_fields).
        "course": None if weather else _clean(source.get("course")),
        "speed": None if weather else _clean(source.get("speed")),
        "altitude": _clean(source.get("altitude")),
        "path": _clean(",".join(path) if isinstance(path, list) else path),
        "raw": packet,
        "ts": int(time.time() * 1000),
        **weather,
        **_object_fields(source),
        **_message_fields(source),
        **_telemetry_fields(source),
    }
    return {key: value for key, value in event.items() if value is not None}


# ── backend ingest ────────────────────────────────────────────────────────────


def post_event(ingest_url: str, secret: str, event: dict) -> bool:
    """POST one event to the backend APRS ingest endpoint. Returns success.

    The backend routes the event to the single active APRS decode session, so no
    radio id is sent.
    """
    payload = json.dumps({"event": event}).encode("utf-8")
    request = urllib.request.Request(
        ingest_url,
        data=payload,
        headers={"Content-Type": "application/json", "X-Decode-Secret": secret},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            return 200 <= response.status < 300
    except urllib.error.HTTPError as exc:
        # 409 = "aprs decode not active": the expected idle response between
        # sessions, so don't treat it as an error worth logging.
        if exc.code != 409:
            print(f"[aprs] ingest POST failed: {exc}", file=sys.stderr, flush=True)
        return False
    except (urllib.error.URLError, OSError) as exc:
        print(f"[aprs] ingest POST failed: {exc}", file=sys.stderr, flush=True)
        return False


class HubLink:
    """Logs the radio hub becoming unreachable once and coming back once.

    The supervisor polls the hub's decode config every couple of seconds, so a
    line per failed poll fills the log whenever the hub is starting or
    restarting (a `docker compose up` starts this container before the hub
    answers). Only "not there" failures are quietened — no connection, the
    gateway answering for a hub that is down, or no hub registered yet — while
    any other HTTP error means the hub answered, so it is still logged every
    time.
    """

    def __init__(self, clock=time.monotonic) -> None:
        self._clock = clock
        self._connected = False
        self._unreachable_since: float | None = None

    def reached(self, url: str) -> None:
        """The hub answered: say so the first time, and after every outage."""
        if self._unreachable_since is not None:
            waited = self._clock() - self._unreachable_since
            _log_hub(f"connected to the radio hub through {_origin(url)} after {waited:.1f} s")
        elif not self._connected:
            _log_hub(f"connected to the radio hub through {_origin(url)}")
        self._connected = True
        self._unreachable_since = None

    def unreachable(self, url: str, error: object) -> None:
        """A poll found no hub: log the first one, then retry quietly."""
        if self._unreachable_since is not None:
            return
        self._unreachable_since = self._clock()
        _log_hub(f"waiting for the radio hub through {_origin(url)} ({error}); retrying quietly")


def _origin(url: str) -> str:
    """scheme://host:port of a URL, the part that says where the hub is reached."""
    parts = urllib.parse.urlsplit(url)
    return f"{parts.scheme}://{parts.netloc}"


def _log_hub(message: str) -> None:
    print(f"[aprs] {message}", file=sys.stderr, flush=True)


_hub_link = HubLink()

# The gateway's answers for a hub that is registered but not serving: it can't
# be dialled (502), the registry marks it unavailable (503), or it timed out (504).
_HUB_UNAVAILABLE_STATUSES = frozenset({502, 503, 504})


def fetch_decode_config(config_url: str, secret: str) -> dict:
    """GET the hub's APRS decode config (``active`` gate, ``pcmFeed``). {} on failure.

    Polled while idle so Direwolf is only launched once the hub is actually
    serving PCM. Network/parse failures are non-fatal — the supervisor simply
    keeps idling until the hub is reachable.
    """
    request = urllib.request.Request(config_url, headers={"X-Decode-Secret": secret}, method="GET")
    try:
        with urllib.request.urlopen(request, timeout=5) as response:
            body = response.read()
    except urllib.error.HTTPError as exc:
        if exc.code in _HUB_UNAVAILABLE_STATUSES:
            _hub_link.unreachable(config_url, f"HTTP {exc.code}")
            return {}
        _hub_link.reached(config_url)
        print(f"[aprs] decode-config fetch failed: {exc}", file=sys.stderr, flush=True)
        return {}
    except (urllib.error.URLError, OSError) as exc:
        _hub_link.unreachable(config_url, getattr(exc, "reason", exc))
        return {}
    try:
        config = json.loads(body.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        # Not the hub answering: with no hub registered yet, the gateway hands
        # the path to the app, whose SPA fallback replies with its HTML page.
        _hub_link.unreachable(config_url, "no radio hub registered yet")
        return {}
    _hub_link.reached(config_url)
    return config if isinstance(config, dict) else {}


def pcm_feed_address(config: dict) -> tuple[str, int] | None:
    """``(host, port)`` of the hub's PCM feed from a config reply, or None.

    None when the reply doesn't carry a usable one (no ``pcmFeed``, a blank host,
    a port that isn't a number): there is then nothing to connect to.
    """
    endpoint = config.get("pcmFeed")
    if not isinstance(endpoint, dict):
        return None
    host = endpoint.get("host")
    port = endpoint.get("port")
    if not isinstance(host, str) or not host or isinstance(port, bool) or not isinstance(port, int):
        return None
    return host, port


def build_direwolf_command() -> list[str]:
    """Assemble the Direwolf command line.

    ``-c`` points at the bundled config file, which Direwolf cannot run without
    (see :data:`_DIREWOLF_CONFIG`). ``-t 0`` disables coloured output (so stdout
    parses cleanly), ``-r 48000 -b 16`` matches the backend's 48 kHz mono s16 PCM,
    ``-B 1200`` selects the standard APRS AFSK1200 modem, and the trailing ``-``
    reads audio from stdin (fed from the backend PCM socket by :func:`pump_pcm`).
    Command-line options are applied after the config file, so these win over it.
    """
    config = os.environ.get("DIREWOLF_CONFIG", "").strip() or _DIREWOLF_CONFIG
    command = [
        "direwolf",
        "-c",
        config,
        "-t",
        "0",
        "-r",
        "48000",
        "-b",
        "16",
        "-B",
        "1200",
        "-",
    ]
    extra = os.environ.get("APRS_EXTRA_ARGS", "").strip()
    if extra:
        command.extend(shlex.split(extra))
    return command


def describe_direwolf_exit(status: int, ran_seconds: float) -> str | None:
    """Describe an abnormal Direwolf exit, or None when it looks normal.

    A healthy run ends when the backend stops serving PCM: Direwolf reaches EOF
    on stdin and exits 0, having decoded for as long as the session lasted. A
    non-zero status, or an exit within :data:`_STARTUP_SECONDS` of launch, means
    it never got as far as decoding — a missing or invalid config file and an
    unopenable audio output device both exit immediately. Those would otherwise
    show only as a silent relaunch every few seconds with no packets ever
    arriving, so the caller logs whatever this returns.
    """
    if status != 0:
        return f"direwolf exited with status {status} after {ran_seconds:.1f}s"
    if ran_seconds < _STARTUP_SECONDS:
        return f"direwolf exited after only {ran_seconds:.1f}s without decoding"
    return None


def pump_pcm(
    pcm_sock: socket.socket, process: subprocess.Popen
) -> None:  # pragma: no cover - thread/socket I/O
    """Copy PCM bytes from the backend socket into Direwolf's stdin until EOF.

    When the backend stops serving (session ended / bounced), the socket closes,
    Direwolf gets stdin EOF and exits, and the supervisor returns to idling.
    """
    try:
        assert process.stdin is not None
        stdin_buffer = process.stdin.buffer
        while True:
            data = pcm_sock.recv(4096)
            if not data:
                break
            stdin_buffer.write(data)
            stdin_buffer.flush()
    except (OSError, ValueError):
        pass
    finally:
        try:
            if process.stdin is not None:
                process.stdin.close()
        except OSError:
            pass


def _event_worker(
    ingest_url: str, secret: str, events: queue.Queue
) -> None:  # pragma: no cover - thread
    """Drain parsed events and POST them, off the Direwolf read path."""
    while True:
        event = events.get()
        if event is None:
            return
        post_event(ingest_url, secret, event)


def handle_line(line: str, events: queue.Queue) -> None:
    """Turn one Direwolf stdout line into queued log + structured events.

    Recognised packet lines are forwarded verbatim as a ``log`` event (the raw
    packet view) and, when aprslib can parse them, additionally as a structured
    ``aprs`` event. Non-packet chatter yields nothing. Events are dropped rather
    than blocking if the worker queue is full (the UI is a courtesy view).
    """
    packet = extract_packet(line)
    if packet is None:
        return
    for event in ({"type": "log", "line": packet}, parse_aprs_packet(packet)):
        if event is None:
            continue
        try:
            events.put_nowait(event)
        except queue.Full:
            pass


def run_direwolf_once(
    events: queue.Queue, pcm_host: str, pcm_port: int
) -> None:  # pragma: no cover - drives a subprocess
    """Run Direwolf once against the backend PCM feed until the feed ends.

    Connects to the backend PCM socket first; if the backend isn't serving yet
    (race between the config flip and the PCM listener), the connect fails and the
    caller retries. Direwolf's own output is echoed to stderr so the container log
    shows what it is doing.
    """
    try:
        pcm_sock = socket.create_connection((pcm_host, pcm_port), timeout=10)
    except OSError as exc:
        print(
            f"[aprs] PCM connect to {pcm_host}:{pcm_port} failed: {exc}",
            file=sys.stderr,
            flush=True,
        )
        return

    command = build_direwolf_command()
    print(f"[aprs] launching: {' '.join(command)}", file=sys.stderr, flush=True)
    started = time.monotonic()
    process = subprocess.Popen(  # noqa: S603 - command built from trusted env, not user input
        command,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=1,
    )
    pump = threading.Thread(target=pump_pcm, args=(pcm_sock, process), daemon=True)
    pump.start()
    try:
        assert process.stdout is not None
        for line in process.stdout:
            sys.stderr.write(line)  # surface Direwolf's raw output in the logs
            sys.stderr.flush()
            handle_line(line, events)
    finally:
        try:
            pcm_sock.close()
        except OSError:
            pass
        process.terminate()
        try:
            status = process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            status = process.wait()
        problem = describe_direwolf_exit(status, time.monotonic() - started)
        if problem:
            print(
                f"[aprs] {problem} — see Direwolf's output above; the supervisor "
                "will retry, but nothing decodes until this is fixed",
                file=sys.stderr,
                flush=True,
            )


def main() -> int:  # pragma: no cover - container entrypoint loop
    gateway_url = os.environ.get("SENTINEL_GATEWAY_URL", "http://gateway:8080").rstrip("/")
    ingest_url = f"{gateway_url}/api/sdr/aprs/ingest"
    config_url = f"{gateway_url}/api/sdr/aprs/config"

    secret = resolve_secret()
    if not secret:
        print(
            "[aprs] no decoder credential (DECODER_CREDENTIALS_FILE) — refusing to start",
            file=sys.stderr,
            flush=True,
        )
        return 2

    # One background poster for the whole process lifetime (bounded queue, drops
    # when full so it never backpressures Direwolf).
    events: queue.Queue = queue.Queue(maxsize=256)
    threading.Thread(
        target=_event_worker, args=(ingest_url, secret, events), daemon=True
    ).start()

    # Launch Direwolf only while an APRS session is serving PCM (config["active"]);
    # otherwise idle-poll so we don't spin connecting to a closed PCM port.
    retry_seconds = 3
    idle_poll_seconds = 2
    while True:
        config = fetch_decode_config(config_url, secret)
        if not config.get("active"):
            time.sleep(idle_poll_seconds)
            continue
        pcm_feed = pcm_feed_address(config)
        if pcm_feed is None:
            print(
                "[aprs] the hub's decode config names no PCM feed — is the hub older than this decoder?",
                file=sys.stderr,
                flush=True,
            )
            time.sleep(idle_poll_seconds)
            continue
        try:
            run_direwolf_once(events, *pcm_feed)
        except KeyboardInterrupt:
            return 0
        time.sleep(retry_seconds)


if __name__ == "__main__":
    sys.exit(main())
