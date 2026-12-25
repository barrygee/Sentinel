"""Chooses the likeliest node for each place in a chain of radios that heard one another.

A path names each hop by as little as one byte of its key, so several nodes can
fit, and so can one that hasn't advertised yet. LoRa links are short, so the right
nodes are the ones that make the whole chain short. A node is only called certain
when every other choice for its place would make the chain clearly longer.
"""

from __future__ import annotations

import math
from collections.abc import Sequence
from dataclasses import dataclass

from sentinel_meshcore.topology.directory import KnownNode

_EARTH_RADIUS_KM = 6371.0
# A candidate that stands for a node nobody has heard advertise.
UNKNOWN_NODE = None
type Candidate = KnownNode | None

# Tuned on 6,000 real hops with 3-byte prefixes cut to one byte, on a mesh of 870 repeaters.
# With them all known, 1-2% came out certain but wrong; with half of them unknown, 5% (35%
# before UNKNOWN_NODE). Two bytes were always right.
# The length assumed for a link to a node with no position: long, so placed nodes are preferred.
UNPLACED_LINK_KM = 80.0
# And to an unknown node. A known node that needs longer links than this isn't believable.
UNKNOWN_LINK_KM = 110.0
# How much shorter the chain must be than with any other choice for a node to be certain.
CERTAIN_MARGIN_KM = 60.0
# Choices closer than this are a toss-up, so none is offered as the best guess.
TOSS_UP_MARGIN_KM = 1.0


@dataclass(frozen=True)
class ChosenNode:
    """The node chosen for one place in a chain."""

    # None when no known node fits believably, or nothing tells the candidates apart.
    node: KnownNode | None
    # True when another node may be there; ``candidates`` then lists the known ones, likeliest first.
    ambiguous: bool
    candidates: tuple[KnownNode, ...] = ()


def _link_km(sender: Candidate, receiver: Candidate) -> float:
    """The length of a direct link between two nodes."""
    if sender is None or receiver is None:
        return UNKNOWN_LINK_KM
    if sender.unit_vector is None or receiver.unit_vector is None:
        return UNPLACED_LINK_KM
    # The straight line through the Earth: near enough the surface distance at radio ranges.
    return math.dist(sender.unit_vector, receiver.unit_vector) * _EARTH_RADIUS_KM


def _shortest_lengths(places: Sequence[Sequence[Candidate]]) -> list[list[float]]:
    """For each candidate, the length in km of the shortest chain from the first place up to it."""
    lengths: list[list[float]] = []
    previous: Sequence[Candidate] = ()
    for candidates in places:
        if previous:
            reached = list(zip(previous, lengths[-1], strict=True))
            lengths.append(
                [min(length + _link_km(node, candidate) for node, length in reached) for candidate in candidates]
            )
        else:
            # The start, or after a hop nobody knows, which says nothing about its neighbours.
            lengths.append([0.0] * len(candidates))
        previous = candidates
    return lengths


def _choose(candidates: Sequence[Candidate], chain_lengths: list[float]) -> ChosenNode:
    ranked = sorted(zip(chain_lengths, candidates, strict=True), key=lambda pair: pair[0])
    known_nodes = tuple(candidate for _length, candidate in ranked if candidate is not None)
    if not known_nodes:
        return ChosenNode(None, ambiguous=False)
    shortest, best = ranked[0]
    margin = ranked[1][0] - shortest if len(ranked) > 1 else math.inf
    if best is not None and margin >= CERTAIN_MARGIN_KM:
        return ChosenNode(best, ambiguous=False)
    return ChosenNode(None if margin < TOSS_UP_MARGIN_KM else best, ambiguous=True, candidates=known_nodes)


def choose_nodes(places: Sequence[Sequence[Candidate]]) -> list[ChosenNode]:
    """Choose a node for each place, given the nodes that fit it, in the order the packet went."""
    forward = _shortest_lengths(places)
    backward = _shortest_lengths(places[::-1])[::-1]
    return [
        _choose(candidates, [before + after for before, after in zip(up_to, onwards, strict=True)])
        for candidates, up_to, onwards in zip(places, forward, backward, strict=True)
    ]
