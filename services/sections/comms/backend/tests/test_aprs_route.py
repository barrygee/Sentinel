"""Reading a packet's route from its TNC2 header (``sentinel_comms.aprs_packet.route``)."""

import pytest

from sentinel_comms.aprs_packet.route import MAX_HOPS, parse_packet_route


def _hops(packet: str) -> list[tuple[str | None, bool]]:
    route = parse_packet_route(packet)
    assert route is not None
    return [(hop["callsign"], hop["gateway"]) for hop in route["hops"]]


@pytest.mark.parametrize(
    ("path", "relays"),
    [
        pytest.param("", [], id="no path"),
        pytest.param(",WIDE1-1,WIDE2-1", [], id="hops allowed but none used"),
        pytest.param(",MB7UAA*,WIDE2-1", ["MB7UAA"], id="unused alias after the star is not a hop"),
        pytest.param(",MB7UAA,WIDE1*", ["MB7UAA"], id="alias belongs to the callsign before it"),
        pytest.param(",MB7UBB,WIDE1,MB7UAA-2*", ["MB7UBB", "MB7UAA-2"], id="earlier entries are used too"),
        pytest.param(",MB7UAA*,WIDE1*,2E0ABC*,WIDE2*", ["MB7UAA", "2E0ABC"], id="every used entry starred"),
        pytest.param(",WIDE1*", [None], id="relay that did not identify itself"),
        pytest.param(",MB7UAA,WIDE1,WIDE2*", ["MB7UAA", None], id="second alias is another, unnamed relay"),
        pytest.param(",NOGATE,MB7UAA*", ["MB7UAA"], id="gateway request is not a hop"),
        pytest.param(",mb7uaa*", ["MB7UAA"], id="lower case"),
    ],
)
def test_reads_the_relays_a_packet_used(path, relays):
    assert _hops(f"M0ABC-9>APRS{path}:!x") == [(relay, False) for relay in relays]


def test_keeps_the_path_as_received():
    route = parse_packet_route("M0ABC-9>APRS,MB7UAA*,WIDE2-1:!x:y")
    assert route is not None
    assert route["path"] == "MB7UAA*,WIDE2-1"


def test_a_third_party_packet_is_led_by_the_gateway_that_sent_it():
    assert _hops("mb7ugw>APRS,MB7UAA*:}M0ABC>APRS,TCPIP,MB7UGW*:!x") == [("MB7UGW", True), ("MB7UAA", False)]


def test_a_third_party_packet_heard_from_its_gateway_is_not_direct():
    assert _hops("MB7UGW>APRS:}M0ABC>APRS,TCPIP,MB7UGW*:!x") == [("MB7UGW", True)]


def test_an_overlong_path_is_cut_to_what_ax25_allows():
    path = ",".join(f"M{digit}ABC" for digit in range(10))
    assert len(_hops(f"M0ABC>APRS,{path}*:!x")) == MAX_HOPS


@pytest.mark.parametrize("packet", ["", "no header", "M0ABC:!x", ">APRS:!x", "M0ABC>APRS"])
def test_a_line_without_a_header_has_no_route(packet):
    assert parse_packet_route(packet) is None
