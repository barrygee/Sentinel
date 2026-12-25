"""Working out a packet's route (``sentinel_meshcore.topology``).

What matters: names of a byte or two resolve to the nodes that make a believable
path; anything less than sure is marked so; and a link is counted once per
packet, only between nodes known for sure.
"""

from __future__ import annotations

import pytest
from mesh_nodes import directory_of, node_at, whole_key

from sentinel_meshcore.topology import directory as directory_module
from sentinel_meshcore.topology import links as links_module
from sentinel_meshcore.topology.chain import UNKNOWN_NODE, choose_nodes
from sentinel_meshcore.topology.directory import MAX_CANDIDATES
from sentinel_meshcore.topology.links import LinkCounter
from sentinel_meshcore.topology.route import Hearing, PacketEnds, RouteResolver


class TestDirectory:
    def test_finds_by_prefix_of_any_length_latest_heard_first(self):
        older, newer = node_at("ab01", heard_ms=1), node_at("ab02", heard_ms=2)
        directory = directory_of(older, newer, node_at("cd"))
        assert directory.with_prefix("ab", relays_only=False) == (newer, older)
        assert directory.with_prefix("ab01", relays_only=False) == (older,)
        assert directory.with_prefix("ef", relays_only=False) == ()

    def test_only_repeaters_and_rooms_relay(self):
        nodes = [node_at(f"ab{index}", role=role) for index, role in enumerate(("repeater", "room", "companion"))]
        directory = directory_of(*nodes)
        assert set(directory.with_prefix("ab", relays_only=True)) == set(nodes[:2])
        assert set(directory.with_prefix("ab", relays_only=False)) == set(nodes)

    def test_a_new_advert_changes_an_earlier_lookup(self):
        directory = directory_of(node_at("ab01"))
        directory.with_prefix("ab", relays_only=True)
        directory.put(node_at("ab02", heard_ms=5))
        assert [node.public_key for node in directory.with_prefix("ab", relays_only=True)] == [
            whole_key("ab02"),
            whole_key("ab01"),
        ]

    def test_renaming_moves_only_that_node(self):
        first, second = node_at("aa", name="Hill"), node_at("bb", name="Hill")
        directory = directory_of(first, second)
        renamed = node_at("aa", name="Peak")
        directory.put(renamed)
        assert directory.with_name("Hill") == (second,)
        assert directory.with_name("Peak") == (renamed,)
        directory.put(node_at("bb", name=None))
        assert directory.with_name("Hill") == ()

    def test_replacing_all_forgets_the_rest(self):
        directory = directory_of(node_at("ab", name="Hill"))
        directory.with_prefix("ab", relays_only=True)
        directory.replace_all([])
        assert directory.get(whole_key("ab")) is None
        assert directory.with_prefix("ab", relays_only=True) == ()
        assert directory.with_name("Hill") == ()

    def test_candidates_are_capped_at_the_latest_heard(self):
        directory = directory_of(*(node_at(f"ab{index:02x}", heard_ms=index) for index in range(MAX_CANDIDATES + 5)))
        found = directory.with_prefix("ab", relays_only=True)
        assert len(found) == MAX_CANDIDATES
        assert min(node.last_heard_ms for node in found) == 5

    def test_remembered_lookups_are_bounded(self, monkeypatch):
        monkeypatch.setattr(directory_module, "_MAX_REMEMBERED_LOOKUPS", 2)
        directory = directory_of(node_at("ab"))
        for prefix in ("01", "02", "ab"):
            directory.with_prefix(prefix, relays_only=True)
        assert len(directory._remembered_lookups) == 1
        assert directory.with_prefix("ab", relays_only=True) == (node_at("ab"),)


class TestChain:
    def test_nothing_to_choose(self):
        assert choose_nodes([]) == []

    def test_a_lone_candidate_is_certain(self):
        [chosen] = choose_nodes([[node_at("aa")]])
        assert (chosen.node, chosen.ambiguous, chosen.candidates) == (node_at("aa"), False, ())

    def test_no_known_candidate_is_neither_node_nor_ambiguous(self):
        for candidates in ([], [UNKNOWN_NODE]):
            [chosen] = choose_nodes([candidates])
            assert (chosen.node, chosen.ambiguous, chosen.candidates) == (None, False, ())

    def test_the_candidate_on_the_way_wins_whichever_end_is_known(self):
        near, far, anchor = node_at("ab01", 10), node_at("ab02", 400), node_at("cc", 0)
        assert choose_nodes([[anchor], [far, near]])[1].node == near
        [chosen, _anchor] = choose_nodes([[far, near], [anchor]])
        assert (chosen.node, chosen.ambiguous) == (near, False)

    def test_a_choice_is_settled_through_an_uncertain_neighbour(self):
        # Neither middle place touches both ends, but only one pair makes a short chain.
        start, end = node_at("aa", 0), node_at("dd", 90)
        first, second = [node_at("b1", 30), node_at("b2", 900)], [node_at("c1", 60), node_at("c2", 930)]
        chosen = choose_nodes([[start], first, second, [end]])
        assert [choice.node for choice in chosen] == [start, first[0], second[0], end]
        assert not any(choice.ambiguous for choice in chosen)

    @pytest.mark.parametrize(("detour_km", "is_ambiguous"), [(59, True), (61, False)])
    def test_certain_only_when_clearly_shorter(self, detour_km, is_ambiguous):
        near, other = node_at("ab01", 10), node_at("ab02", 10 + detour_km)
        chosen = choose_nodes([[node_at("cc", 0)], [other, near]])[1]
        assert (chosen.node, chosen.ambiguous) == (near, is_ambiguous)
        assert chosen.candidates == ((near, other) if is_ambiguous else ())

    def test_a_toss_up_offers_no_guess(self):
        east, west = node_at("ab01", 10), node_at("ab02", -10)
        chosen = choose_nodes([[node_at("cc", 0)], [east, west]])[1]
        assert chosen.node is None
        assert chosen.ambiguous
        assert set(chosen.candidates) == {east, west}

    def test_a_node_without_a_position_loses_to_a_near_one_and_beats_a_far_one(self):
        unplaced, anchor = node_at("ab01", None), node_at("cc", 0)
        assert choose_nodes([[anchor], [unplaced, node_at("ab02", 5)]])[1].node == node_at("ab02", 5)
        assert choose_nodes([[anchor], [unplaced, node_at("ab03", 300)]])[1].node == unplaced

    def test_an_unknown_node_is_believed_over_an_impossible_link(self):
        anchor = node_at("cc", 0)
        near, far = node_at("ab01", 10), node_at("ab02", 500)
        believable = choose_nodes([[anchor], [near, UNKNOWN_NODE]])[1]
        assert (believable.node, believable.ambiguous) == (near, False)
        impossible = choose_nodes([[anchor], [far, UNKNOWN_NODE]])[1]
        assert (impossible.node, impossible.ambiguous, impossible.candidates) == (None, True, (far,))

    def test_a_gap_says_nothing_about_its_neighbours(self):
        far_apart = choose_nodes([[node_at("aa", 0)], [], [node_at("bb", 5_000)]])
        assert [choice.node for choice in far_apart] == [node_at("aa", 0), None, node_at("bb", 5_000)]


SENDER, FIRST, SECOND, OBSERVER = (
    node_at("a1", 0, role="companion", name="Walker"),
    node_at("b1b1", 30, name="First"),
    node_at("c1c1", 60, name="Second"),
    node_at("d1", 90, name="Observer"),
)


@pytest.fixture()
def resolver() -> RouteResolver:
    return RouteResolver(directory_of(SENDER, FIRST, SECOND, OBSERVER))


def flood(*hops: str, observer: str = OBSERVER.public_key) -> Hearing:
    return Hearing(observer, is_flood=True, hops=hops)


def described(stops) -> list[tuple[str, str | None]]:
    return [(stop.kind, stop.node.name if stop.node else None) for stop in stops]


class TestRoute:
    def test_flood_runs_from_the_sender_to_the_observer(self, resolver):
        route = resolver.resolve(PacketEnds(sender_key=SENDER.public_key), flood("b1b1", "c1c1"))
        assert route.meaning == "travelled"
        assert described(route.stops) == [
            ("sender", "Walker"),
            ("hop", "First"),
            ("hop", "Second"),
            ("observer", "Observer"),
        ]
        assert route.sender is route.stops[0]
        assert route.observer is route.stops[-1]
        assert route.destination is None
        assert route.certain_links == [
            (SENDER.public_key, FIRST.public_key),
            (FIRST.public_key, SECOND.public_key),
            (SECOND.public_key, OBSERVER.public_key),
        ]

    def test_flood_from_nobody_starts_at_the_first_hop(self, resolver):
        route = resolver.resolve(PacketEnds(), flood("b1b1"))
        assert described(route.stops) == [("hop", "First"), ("observer", "Observer")]
        assert route.sender is None

    def test_a_companion_is_never_a_hop(self, resolver):
        [hop, _observer] = resolver.resolve(PacketEnds(), flood("a100")).stops
        assert (hop.named_as, hop.public_key, hop.node, hop.ambiguous) == ("a100", None, None, False)

    def test_an_unheard_of_whole_key_is_certain_but_nameless(self, resolver):
        stranger = whole_key("ee")
        route = resolver.resolve(PacketEnds(sender_key=stranger), flood(observer=whole_key("ff")))
        assert (route.sender.public_key, route.sender.node, route.sender.ambiguous) == (stranger, None, False)
        assert route.observer.public_key == whole_key("ff")
        assert route.certain_links == []

    def test_direct_shows_what_was_ahead_and_counts_no_links(self, resolver):
        route = resolver.resolve(
            PacketEnds(sender_key=SENDER.public_key, destination_key=OBSERVER.public_key),
            Hearing(FIRST.public_key, is_flood=False, hops=("c1c1",)),
        )
        assert route.meaning == "ahead"
        assert described(route.stops) == [("hop", "Second"), ("destination", "Observer")]
        assert route.destination is route.stops[-1]
        assert (route.sender.node, route.observer.node) == (SENDER, FIRST)
        assert route.certain_links == []

    def test_direct_to_nobody_named_on_its_last_leg_has_no_stops(self, resolver):
        route = resolver.resolve(PacketEnds(), Hearing(OBSERVER.public_key, is_flood=False, hops=()))
        assert (route.stops, route.destination, route.observer.node) == ((), None, OBSERVER)

    def test_trace_runs_through_the_hops_it_has_done(self, resolver):
        trace = Hearing(OBSERVER.public_key, is_flood=False, hops=(), trace_hops=("b1b1", "c1c1"))
        route = resolver.resolve(PacketEnds(sender_key=SENDER.public_key), trace)
        assert route.meaning == "travelled"
        assert described(route.stops) == [("hop", "First"), ("hop", "Second"), ("observer", "Observer")]
        # Known, but where the trace started from isn't on its path.
        assert route.sender.node == SENDER
        assert route.certain_links[0] == (FIRST.public_key, SECOND.public_key)

    def test_a_one_byte_name_far_from_its_neighbours_is_not_believed(self):
        far = node_at("b1", 800)
        route = RouteResolver(directory_of(far, OBSERVER)).resolve(PacketEnds(), flood("b1"))
        hop = route.stops[0]
        assert (hop.node, hop.public_key, hop.ambiguous, hop.candidates) == (None, None, True, (far,))
        assert hop.could_be(far.public_key)
        assert not hop.could_be(OBSERVER.public_key)

    def test_a_two_byte_name_is_believed_even_far_away(self):
        far = node_at("b1b1", 800)
        hop = RouteResolver(directory_of(far, OBSERVER)).resolve(PacketEnds(), flood("b1b1")).stops[0]
        assert (hop.node, hop.ambiguous) == (far, False)

    def test_a_one_byte_destination_alone_is_only_a_candidate(self, resolver):
        route = resolver.resolve(PacketEnds(destination_key="a1"), flood())
        assert (route.destination.node, route.destination.ambiguous) == (None, True)
        assert route.destination.candidates == (SENDER,)

    def test_a_claimed_name_is_a_guess_however_well_it_fits(self, resolver):
        route = resolver.resolve(PacketEnds(sender_name="Walker"), flood("b1b1"))
        assert (route.sender.node, route.sender.public_key) == (SENDER, SENDER.public_key)
        assert route.sender.ambiguous
        assert route.sender.candidates == (SENDER,)
        assert route.certain_links == [(FIRST.public_key, OBSERVER.public_key)]

    def test_a_name_that_looks_like_a_key_is_not_one(self, resolver):
        route = resolver.resolve(PacketEnds(sender_name="e" * 64), flood())
        assert (route.sender.public_key, route.sender.ambiguous) == (None, False)

    def test_an_observer_that_is_also_the_last_hop_is_no_link(self, resolver):
        route = resolver.resolve(PacketEnds(), flood("b1b1", observer=FIRST.public_key))
        assert route.certain_links == []


class TestLinkCounter:
    def test_counts_a_link_once_per_packet(self):
        counter = LinkCounter()
        assert counter.take_new("p1", [("a", "b"), ("b", "c"), ("a", "b")]) == [("a", "b"), ("b", "c")]
        assert counter.take_new("p1", [("a", "b"), ("b", "d")]) == [("b", "d")]
        assert counter.take_new("p2", [("a", "b")]) == [("a", "b")]

    def test_forgets_the_packet_untouched_longest(self, monkeypatch):
        monkeypatch.setattr(links_module, "REMEMBERED_PACKETS", 2)
        counter = LinkCounter()
        counter.take_new("p1", [("a", "b")])
        counter.take_new("p2", [("a", "b")])
        counter.take_new("p1", [])
        counter.take_new("p3", [])
        assert counter.take_new("p1", [("a", "b")]) == []
        assert counter.take_new("p2", [("a", "b")]) == [("a", "b")]
