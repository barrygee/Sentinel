"""
tests/backend/test_decoder_aprs_entrypoint.py

Tests for the APRS decoder sidecar's pure logic (decoder/aprs/entrypoint.py,
and the shared packet parser it imports, sentinel_comms/aprs_packet/parser.py):
Direwolf stdout → TNC2 extraction, aprslib-based structured parsing, ingest POST,
config fetch, command assembly, and line handling. The module lives in the
separate aprs-decoder image; it imports aprslib (not installed in the backend
venv), so a lightweight fake aprslib is injected before loading it by path. The
long-running loops (main/run_direwolf_once/pump_pcm) drive real subprocesses/
sockets and are not exercised.
"""

import importlib.util
import queue as _queue
import sys
import types
from pathlib import Path
from unittest.mock import patch

from tests.backend.aprs_decoder_test_helpers import aprs_packet_modules

_ENTRYPOINT_PATH = (
    Path(__file__).resolve().parents[2] / "decoder" / "aprs" / "entrypoint.py"
)


def _load_entrypoint():
    fake_aprslib = types.ModuleType("aprslib")
    fake_aprslib.parse = lambda packet: {}  # replaced per-test
    fake_aprslib.ParseError = type("ParseError", (Exception,), {})
    fake_aprslib.UnknownFormat = type("UnknownFormat", (Exception,), {})
    sys.modules["aprslib"] = fake_aprslib
    packet_modules = aprs_packet_modules(fake_aprslib)
    sys.modules.update(packet_modules)
    spec = importlib.util.spec_from_file_location("aprs_entrypoint", _ENTRYPOINT_PATH)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module, packet_modules["aprs_packet.parser"]


# The entrypoint, and the copy of the shared packet parser it imported (bound to
# the fake aprslib, which the tests steer through `packet_parser.aprslib`).
entrypoint, packet_parser = _load_entrypoint()


# ── extract_packet ────────────────────────────────────────────────────────────


class TestExtractPacket:
    def test_channel_prefixed_line(self):
        line = "[0.1] M0ABC-9>APU25N,WIDE1-1:!5129.83N/00005.32W>Test"
        assert (
            entrypoint.extract_packet(line)
            == "M0ABC-9>APU25N,WIDE1-1:!5129.83N/00005.32W>Test"
        )

    def test_bare_channel_prefix(self):
        assert entrypoint.extract_packet("[0] G0XYZ>APRS:hello") == "G0XYZ>APRS:hello"

    def test_slicer_prefix(self):
        # Direwolf's DEFAULT 1200-baud modem is "A+" (one demodulator, many
        # slicers), so real output is "[chan.slice]" — not the bare "[chan]".
        assert entrypoint.extract_packet("[0.2] G0XYZ>APRS:hi") == "G0XYZ>APRS:hi"

    def test_subchannel_and_slicer_prefix(self):
        # Multiple demodulators AND slicers (e.g. APRS_EXTRA_ARGS="-P ABC+")
        # produce a three-part "[chan.subchan.slice]" prefix.
        assert entrypoint.extract_packet("[0.1.2] G0XYZ>APRS:hi") == "G0XYZ>APRS:hi"

    def test_non_packet_line_is_none(self):
        assert entrypoint.extract_packet("M0ABC-9 audio level = 50") is None

    def test_blank_line_is_none(self):
        assert entrypoint.extract_packet("   ") is None

    def test_prefix_with_empty_remainder_is_none(self):
        assert entrypoint.extract_packet("[0]    ") is None


# ── _clean ────────────────────────────────────────────────────────────────────


class TestClean:
    def test_none(self):
        assert packet_parser._clean(None) is None

    def test_empty_string(self):
        assert packet_parser._clean("") is None

    def test_whitespace_string(self):
        assert packet_parser._clean("   ") is None

    def test_nonempty_string(self):
        assert packet_parser._clean("hi") == "hi"

    def test_zero_is_kept(self):
        # 0 is a meaningful numeric value (e.g. course due north), not "blank".
        assert packet_parser._clean(0) == 0


# ── parse_aprs_packet ─────────────────────────────────────────────────────────


class TestParseAprsPacket:
    def test_full_packet_maps_fields(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "M0ABC-9",
                "latitude": 51.5,
                "longitude": -0.1,
                "symbol_table": "/",
                "symbol": ">",
                "comment": "rolling",
                "course": 90,
                "speed": 30,
                "altitude": 120,
                "path": ["WIDE1-1", "WIDE2-1"],
            },
        )
        event = entrypoint.parse_aprs_packet("M0ABC-9>APRS:!x")
        assert event["type"] == "aprs"
        assert event["from"] == "M0ABC-9"
        assert event["latitude"] == 51.5
        assert event["symbol"] == "/>"
        assert event["path"] == "WIDE1-1,WIDE2-1"
        assert event["raw"] == "M0ABC-9>APRS:!x"
        assert isinstance(event["ts"], int)

    def test_parse_error_returns_none(self, monkeypatch):
        def _raise(packet):
            raise packet_parser.aprslib.ParseError("bad")

        monkeypatch.setattr(packet_parser.aprslib, "parse", _raise)
        assert entrypoint.parse_aprs_packet("garbage") is None

    def test_blank_optional_fields_omitted(self, monkeypatch):
        # A minimal position packet: only from/lat/lon; blanks are dropped.
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G0XYZ", "latitude": 1.0, "longitude": 2.0},
        )
        event = entrypoint.parse_aprs_packet("G0XYZ>APRS:!x")
        assert event["from"] == "G0XYZ"
        assert "comment" not in event
        assert "course" not in event
        assert "symbol" not in event  # empty table+code collapses to blank → dropped

    def test_third_party_packet_uses_subpacket_position(self, monkeypatch):
        # A relay/IGate third-party packet has no top-level position; the plotted
        # station + fix come from the nested subpacket.
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "MB7UXX",
                "latitude": None,
                "longitude": None,
                "format": "thirdparty",
                "subpacket": {
                    "from": "M8GGQ-D",
                    "latitude": 54.6,
                    "longitude": -1.05,
                    "symbol_table": "/",
                    "symbol": "-",
                    "comment": "gateway",
                },
            },
        )
        event = entrypoint.parse_aprs_packet("MB7UXX>APRS:}M8GGQ-D>...")
        assert event["from"] == "M8GGQ-D"  # the reported station, not the relay
        assert event["latitude"] == 54.6
        assert event["longitude"] == -1.05
        assert event["symbol"] == "/-"
        assert event["comment"] == "gateway"

    def test_string_path_passed_through(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G0XYZ",
                "latitude": 1.0,
                "longitude": 2.0,
                "path": "WIDE1-1",
            },
        )
        event = entrypoint.parse_aprs_packet("G0XYZ>APRS:!x")
        assert event["path"] == "WIDE1-1"


# ── packet types beyond positions ─────────────────────────────────────────────


def _aprslib_rejecting_all_but_positions(monkeypatch, position: dict | None = None):
    """Make the fake aprslib behave like 0.7.2: only "!" position reports parse.

    Items and T# telemetry are what aprslib rejects, so this exercises the
    decoder's own fallbacks. Records every packet aprslib was handed.
    """
    seen: list[str] = []

    def _parse(packet):
        seen.append(packet)
        _header, _, body = packet.partition(":")
        if body.startswith("!") and position is not None:
            return dict(position)
        raise packet_parser.aprslib.UnknownFormat("unsupported")

    monkeypatch.setattr(packet_parser.aprslib, "parse", _parse)
    return seen


class TestParseItemReport:
    _POSITION = {
        "from": "G4OBJ",
        "latitude": 51.5,
        "longitude": -0.1,
        "symbol_table": "/",
        "symbol": "E",
        "comment": "Field day",
    }

    def test_live_item_is_rewritten_as_a_position_and_named(self, monkeypatch):
        seen = _aprslib_rejecting_all_but_positions(monkeypatch, self._POSITION)
        event = entrypoint.parse_aprs_packet(
            "G4OBJ>APRS:)FIELDDAY!5130.00N/00006.00WEField day"
        )
        # aprslib was handed the item's position as a "!" report from the same header.
        assert seen[-1] == "G4OBJ>APRS:!5130.00N/00006.00WEField day"
        assert event["format"] == "item"
        assert event["object_name"] == "FIELDDAY"
        assert event["alive"] is True
        assert event["from"] == "G4OBJ"
        assert event["latitude"] == 51.5
        assert event["raw"] == "G4OBJ>APRS:)FIELDDAY!5130.00N/00006.00WEField day"

    def test_killed_item_is_marked_not_alive(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch, self._POSITION)
        event = entrypoint.parse_aprs_packet("G4OBJ>APRS:)NET_5130.00N/00006.00WE")
        assert event["object_name"] == "NET"
        assert event["alive"] is False

    def test_item_whose_position_aprslib_rejects_is_dropped(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch, position=None)
        assert entrypoint.parse_aprs_packet("G4OBJ>APRS:)FIELDDAY!garbage") is None

    def test_name_shorter_than_three_characters_is_not_an_item(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch, self._POSITION)
        assert (
            entrypoint.parse_aprs_packet("G4OBJ>APRS:)AB!5130.00N/00006.00WE") is None
        )

    def test_packet_without_information_field_is_dropped(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch, self._POSITION)
        assert entrypoint.parse_aprs_packet("G4OBJ>APRS") is None
        assert entrypoint.parse_aprs_packet("G4OBJ>APRS:") is None
        assert entrypoint.parse_aprs_packet(":)FIELDDAY!5130.00N/00006.00WE") is None


class TestParseTelemetryReport:
    def test_full_report_reads_sequence_values_and_bits(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch)
        event = entrypoint.parse_aprs_packet(
            "G4TLM>APRS,WIDE1-1:T#005,199,000,255,073,123.5,01101001"
        )
        assert event["format"] == "telemetry"
        assert event["from"] == "G4TLM"
        assert event["telemetry"] == {
            "seq": "005",
            "vals": [199.0, 0.0, 255.0, 73.0, 123.5],
            "bits": "01101001",
        }
        assert "latitude" not in event

    def test_mic_sequence_and_missing_trailing_fields(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch)
        event = entrypoint.parse_aprs_packet("G4TLM>APRS:T#MIC199,000")
        assert event["telemetry"] == {
            "seq": "MIC",
            "vals": [199.0, 0.0, None, None, None],
        }

    def test_unreadable_values_become_none_and_bits_alone_are_kept(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch)
        event = entrypoint.parse_aprs_packet("G4TLM>APRS:T#001,x,,,,,10000000")
        assert event["telemetry"] == {
            "seq": "001",
            "vals": [None, None, None, None, None],
            "bits": "10000000",
        }

    def test_short_bit_field_is_ignored(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch)
        event = entrypoint.parse_aprs_packet("G4TLM>APRS:T#001,1,2,3,4,5,101")
        assert "bits" not in event["telemetry"]

    def test_report_with_nothing_readable_is_dropped(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch)
        assert entrypoint.parse_aprs_packet("G4TLM>APRS:T#001,a,b,c,d,e,xyz") is None

    def test_non_telemetry_body_is_dropped(self, monkeypatch):
        _aprslib_rejecting_all_but_positions(monkeypatch)
        assert entrypoint.parse_aprs_packet("G4TLM>APRS:T#ABCD,1,2") is None
        assert entrypoint.parse_aprs_packet("G4TLM>APRS:>status text") is None


class TestWeatherFields:
    def test_course_and_speed_become_the_wind(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G4WX",
                "latitude": 51.0,
                "longitude": 0.0,
                "course": 220,
                "speed": 36.0,
                "weather": {"temperature": 12.5, "humidity": 80},
            },
        )
        event = entrypoint.parse_aprs_packet("G4WX>APRS:@x")
        assert event["weather"] == {
            "temperature": 12.5,
            "humidity": 80,
            "wind_direction": 220,
            "wind_speed": 10.0,  # 36 km/h in m/s
        }
        assert "course" not in event
        assert "speed" not in event

    def test_reported_wind_is_not_overwritten(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G4WX",
                "course": 90,
                "speed": 50,
                "weather": {"wind_direction": 180, "wind_speed": 2.0},
            },
        )
        event = entrypoint.parse_aprs_packet("G4WX>APRS:_x")
        assert event["weather"] == {"wind_direction": 180, "wind_speed": 2.0}

    def test_weather_without_course_or_speed_is_kept_as_sent(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G4WX",
                "course": "n/a",
                "weather": {"pressure": 1012.3},
            },
        )
        event = entrypoint.parse_aprs_packet("G4WX>APRS:_x")
        assert event["weather"] == {"pressure": 1012.3}

    def test_empty_or_malformed_weather_leaves_course_and_speed(self, monkeypatch):
        for weather in ({}, "sunny"):
            monkeypatch.setattr(
                packet_parser.aprslib,
                "parse",
                lambda packet, weather=weather: {
                    "from": "M0ABC",
                    "course": 90,
                    "speed": 30,
                    "weather": weather,
                },
            )
            event = entrypoint.parse_aprs_packet("M0ABC>APRS:!x")
            assert "weather" not in event
            assert event["course"] == 90
            assert event["speed"] == 30


class TestObjectFields:
    def test_object_name_is_trimmed_and_state_kept(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G4OBJ",
                "format": "object",
                "object_name": "NET  ",
                "alive": False,
            },
        )
        event = entrypoint.parse_aprs_packet("G4OBJ>APRS:;NET      _x")
        assert event["format"] == "object"
        assert event["object_name"] == "NET"
        assert event["alive"] is False

    def test_missing_alive_flag_means_live(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G4OBJ", "object_name": "NET"},
        )
        assert entrypoint.parse_aprs_packet("G4OBJ>APRS:;x")["alive"] is True

    def test_blank_or_non_text_name_is_not_an_object(self, monkeypatch):
        for name in ("   ", 42):
            monkeypatch.setattr(
                packet_parser.aprslib,
                "parse",
                lambda packet, name=name: {
                    "from": "G4OBJ",
                    "object_name": name,
                    "alive": True,
                },
            )
            event = entrypoint.parse_aprs_packet("G4OBJ>APRS:;x")
            assert "object_name" not in event
            assert "alive" not in event


class TestMessageFields:
    def test_message_fields_are_renamed(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "M0ABC",
                "format": "message",
                "addresse": "G0XYZ",
                "message_text": "hello",
                "msgNo": "42",
            },
        )
        event = entrypoint.parse_aprs_packet("M0ABC>APRS::G0XYZ    :hello{42")
        assert event["format"] == "message"
        assert event["addressee"] == "G0XYZ"
        assert event["message_text"] == "hello"
        assert event["message_id"] == "42"
        assert "response" not in event

    def test_ack_response_is_kept(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G0XYZ",
                "addresse": "M0ABC",
                "response": "ack",
                "msgNo": "42",
            },
        )
        event = entrypoint.parse_aprs_packet("G0XYZ>APRS::M0ABC    :ack42")
        assert event["response"] == "ack"
        assert event["message_id"] == "42"

    def test_bulletin_and_announcement_ids(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G4BLN",
                "bid": "1",
                "identifier": "WX",
                "message_text": "gale",
            },
        )
        event = entrypoint.parse_aprs_packet("G4BLN>APRS::BLN1WX   :gale")
        assert event["bulletin_id"] == "1"
        assert event["bulletin_group"] == "WX"

        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G4BLN", "aid": "Q", "message_text": "rally"},
        )
        assert (
            entrypoint.parse_aprs_packet("G4BLN>APRS::BLNQ     :rally")["bulletin_id"]
            == "Q"
        )


class TestTelemetryFields:
    def test_comment_telemetry_is_forwarded(self, monkeypatch):
        telemetry = {"seq": 1, "vals": [1, 2, 3, 4, 5], "bits": "00000000"}
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G4TLM", "telemetry": telemetry},
        )
        assert entrypoint.parse_aprs_packet("G4TLM>APRS:!x")["telemetry"] == telemetry

    def test_non_dict_telemetry_is_ignored(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G4TLM", "telemetry": "1,2"},
        )
        assert "telemetry" not in entrypoint.parse_aprs_packet("G4TLM>APRS:!x")

    def test_definitions_are_renamed_with_bits_title(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {
                "from": "G4TLM",
                "format": "telemetry-message",
                "addresse": "G4TLM-1",
                "tPARM": ["Battery"],
                "tUNIT": ["V"],
                "tEQNS": [[0, 0.1, 0]],
                "tBITS": "11111111",
                "title": "Weather node",
            },
        )
        event = entrypoint.parse_aprs_packet(
            "G4TLM>APRS::G4TLM-1  :BITS.11111111,Weather node"
        )
        assert event["addressee"] == "G4TLM-1"
        assert event["telemetry_names"] == ["Battery"]
        assert event["telemetry_units"] == ["V"]
        assert event["telemetry_equations"] == [[0, 0.1, 0]]
        assert event["telemetry_bits"] == "11111111"
        assert event["telemetry_title"] == "Weather node"

    def test_blank_title_and_title_without_bits_are_dropped(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G4TLM", "tBITS": "00000000", "title": "  "},
        )
        assert "telemetry_title" not in entrypoint.parse_aprs_packet("G4TLM>APRS::x")

        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "G4TLM", "title": "Stray"},
        )
        assert "telemetry_title" not in entrypoint.parse_aprs_packet("G4TLM>APRS::x")


# ── post_event ────────────────────────────────────────────────────────────────


class TestPostEvent:
    def _response(self, status):
        from unittest.mock import MagicMock

        response = MagicMock()
        response.status = status
        response.__enter__ = lambda self_: response
        response.__exit__ = lambda *args: False
        return response

    def test_success_returns_true(self):
        with patch.object(
            entrypoint.urllib.request, "urlopen", return_value=self._response(200)
        ):
            assert (
                entrypoint.post_event("http://app/ingest", "s", {"from": "X"}) is True
            )

    def test_non_2xx_returns_false(self):
        with patch.object(
            entrypoint.urllib.request, "urlopen", return_value=self._response(500)
        ):
            assert (
                entrypoint.post_event("http://app/ingest", "s", {"from": "X"}) is False
            )

    def test_http_409_is_quiet(self, capsys):
        err = entrypoint.urllib.error.HTTPError(
            "http://app/ingest", 409, "Conflict", {}, None
        )
        with patch.object(entrypoint.urllib.request, "urlopen", side_effect=err):
            assert entrypoint.post_event("http://app/ingest", "s", {}) is False
        assert "ingest POST failed" not in capsys.readouterr().err

    def test_other_http_error_is_logged(self, capsys):
        err = entrypoint.urllib.error.HTTPError(
            "http://app/ingest", 500, "err", {}, None
        )
        with patch.object(entrypoint.urllib.request, "urlopen", side_effect=err):
            assert entrypoint.post_event("http://app/ingest", "s", {}) is False
        assert "ingest POST failed" in capsys.readouterr().err

    def test_network_error_returns_false(self):
        with patch.object(
            entrypoint.urllib.request, "urlopen", side_effect=OSError("boom")
        ):
            assert entrypoint.post_event("http://app/ingest", "s", {}) is False


# ── fetch_decode_config ───────────────────────────────────────────────────────


class TestFetchDecodeConfig:
    def _response(self, status, body):
        from unittest.mock import MagicMock

        response = MagicMock()
        response.status = status
        response.read.return_value = body.encode()
        response.__enter__ = lambda self_: response
        response.__exit__ = lambda *args: False
        return response

    def test_success_returns_config(self):
        with patch.object(
            entrypoint.urllib.request,
            "urlopen",
            return_value=self._response(200, '{"active": true}'),
        ):
            assert entrypoint.fetch_decode_config("http://app/config", "s") == {
                "active": True
            }

    def test_non_2xx_returns_empty(self):
        with patch.object(
            entrypoint.urllib.request,
            "urlopen",
            return_value=self._response(500, "nope"),
        ):
            assert entrypoint.fetch_decode_config("http://app/config", "s") == {}

    def test_network_error_returns_empty(self):
        with patch.object(
            entrypoint.urllib.request, "urlopen", side_effect=OSError("boom")
        ):
            assert entrypoint.fetch_decode_config("http://app/config", "s") == {}


# ── build_direwolf_command ────────────────────────────────────────────────────


class TestBuildDirewolfCommand:
    def test_default_flags(self, monkeypatch):
        monkeypatch.delenv("APRS_EXTRA_ARGS", raising=False)
        monkeypatch.delenv("DIREWOLF_CONFIG", raising=False)
        command = entrypoint.build_direwolf_command()
        assert command[0] == "direwolf"
        assert command[-1] == "-"  # read audio from stdin
        for flag in ("-r", "48000", "-b", "16", "-B", "1200"):
            assert flag in command

    def test_config_file_is_always_passed(self, monkeypatch):
        # Direwolf exits(1) when it cannot open a config file — it has no
        # built-in defaults — so -c is mandatory, not a nicety.
        monkeypatch.delenv("APRS_EXTRA_ARGS", raising=False)
        monkeypatch.delenv("DIREWOLF_CONFIG", raising=False)
        command = entrypoint.build_direwolf_command()
        assert command[command.index("-c") + 1] == entrypoint._DIREWOLF_CONFIG

    def test_config_file_env_override(self, monkeypatch):
        monkeypatch.delenv("APRS_EXTRA_ARGS", raising=False)
        monkeypatch.setenv("DIREWOLF_CONFIG", "/etc/custom.conf")
        command = entrypoint.build_direwolf_command()
        assert command[command.index("-c") + 1] == "/etc/custom.conf"

    def test_blank_config_env_falls_back_to_default(self, monkeypatch):
        monkeypatch.delenv("APRS_EXTRA_ARGS", raising=False)
        monkeypatch.setenv("DIREWOLF_CONFIG", "   ")
        command = entrypoint.build_direwolf_command()
        assert command[command.index("-c") + 1] == entrypoint._DIREWOLF_CONFIG

    def test_extra_args_appended(self, monkeypatch):
        monkeypatch.setenv("APRS_EXTRA_ARGS", "-d x -a 3")
        command = entrypoint.build_direwolf_command()
        assert command[-4:] == ["-d", "x", "-a", "3"]


# ── describe_direwolf_exit ────────────────────────────────────────────────────


class TestDescribeDirewolfExit:
    def test_normal_end_of_session_is_silent(self):
        # Backend stopped serving PCM after a long session: stdin EOF, status 0.
        assert entrypoint.describe_direwolf_exit(0, 600.0) is None

    def test_nonzero_status_is_reported(self):
        message = entrypoint.describe_direwolf_exit(1, 0.2)
        assert message is not None
        assert "status 1" in message

    def test_immediate_clean_exit_is_reported(self):
        message = entrypoint.describe_direwolf_exit(0, 0.5)
        assert message is not None
        assert "without decoding" in message

    def test_nonzero_status_reported_even_after_a_long_run(self):
        message = entrypoint.describe_direwolf_exit(2, 900.0)
        assert message is not None
        assert "status 2" in message


# ── handle_line ───────────────────────────────────────────────────────────────


class TestHandleLine:
    def test_packet_line_queues_log_and_structured(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "M0ABC-9", "latitude": 1.0, "longitude": 2.0},
        )
        events: _queue.Queue = _queue.Queue()
        entrypoint.handle_line("[0.1] M0ABC-9>APRS:!x", events)
        first = events.get_nowait()
        second = events.get_nowait()
        assert first == {"type": "log", "line": "M0ABC-9>APRS:!x"}
        assert second["type"] == "aprs"
        assert events.empty()

    def test_unparseable_packet_queues_only_log(self, monkeypatch):
        def _raise(packet):
            raise packet_parser.aprslib.ParseError("bad")

        monkeypatch.setattr(packet_parser.aprslib, "parse", _raise)
        events: _queue.Queue = _queue.Queue()
        entrypoint.handle_line("[0.1] junk>data:!x", events)
        assert events.get_nowait()["type"] == "log"
        assert events.empty()  # no structured event

    def test_non_packet_line_queues_nothing(self):
        events: _queue.Queue = _queue.Queue()
        entrypoint.handle_line("Direwolf startup banner", events)
        assert events.empty()

    def test_full_queue_is_dropped_not_raised(self, monkeypatch):
        monkeypatch.setattr(
            packet_parser.aprslib,
            "parse",
            lambda packet: {"from": "X", "latitude": 1.0, "longitude": 2.0},
        )
        events: _queue.Queue = _queue.Queue(maxsize=1)
        events.put_nowait({"pre": "existing"})  # already full
        # Must not raise even though both put_nowait calls hit a full queue.
        entrypoint.handle_line("[0] X>APRS:!y", events)
        assert events.qsize() == 1
