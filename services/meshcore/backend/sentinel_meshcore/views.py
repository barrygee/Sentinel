"""What the API and the live stream send: one shape for each thing, whichever way it goes.

Field names are camelCase on the wire; times are Unix milliseconds unless they
say otherwise.
"""

from __future__ import annotations

from typing import Any, Self

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from sentinel_meshcore.packet_log import LoggedPacket, RoutedHearing
from sentinel_meshcore.store.tables import MeshLink, MeshMessage, MeshNode, MeshPacket
from sentinel_meshcore.topology.route import RouteMeaning, RouteStop, StopKind


class _View(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    def to_json(self) -> str:
        """This view as one line of JSON, as the API would send it."""
        return self.model_dump_json(by_alias=True)


class NodeView(_View):
    """A node that has announced itself."""

    public_key: str
    name: str | None
    role: str
    latitude: float | None
    longitude: float | None
    first_heard_at: int
    last_heard_at: int = Field(description="Its last advert")
    last_active_at: int = Field(description="Its last advert, or the last packet it certainly passed on or received")

    @classmethod
    def of(cls, node: MeshNode, last_linked_ms: int = 0) -> Self:
        return cls(
            public_key=node.public_key,
            name=node.name,
            role=node.role,
            latitude=node.latitude,
            longitude=node.longitude,
            first_heard_at=node.first_heard_ms,
            last_heard_at=node.last_heard_ms,
            last_active_at=max(node.last_heard_ms, last_linked_ms),
        )


class LinkView(_View):
    """Two nodes, the second of which heard the first."""

    from_public_key: str
    to_public_key: str
    packet_count: int
    first_heard_at: int
    last_heard_at: int

    @classmethod
    def of(cls, link: MeshLink) -> Self:
        return cls(
            from_public_key=link.from_public_key,
            to_public_key=link.to_public_key,
            packet_count=link.packet_count,
            first_heard_at=link.first_heard_ms,
            last_heard_at=link.last_heard_ms,
        )


class CandidateView(_View):
    """One of several nodes an ambiguous stop may be."""

    public_key: str
    name: str | None


class StopView(_View):
    """One place on a packet's way, and the node believed to be there."""

    kind: StopKind
    named_as: str = Field(description="What the packet called it: a key, the start of one, or a claimed name")
    public_key: str | None = Field(description="Null when nothing known fits, or nothing tells the candidates apart")
    name: str | None
    latitude: float | None
    longitude: float | None
    ambiguous: bool = Field(description="True when publicKey is only the best guess among the candidates")
    candidates: list[CandidateView]

    @classmethod
    def of(cls, stop: RouteStop) -> Self:
        node = stop.node
        return cls(
            kind=stop.kind,
            named_as=stop.named_as,
            public_key=stop.public_key,
            name=node.name if node else None,
            latitude=node.latitude if node else None,
            longitude=node.longitude if node else None,
            ambiguous=stop.ambiguous,
            candidates=[CandidateView(public_key=node.public_key, name=node.name) for node in stop.candidates],
        )

    @classmethod
    def of_optional(cls, stop: RouteStop | None) -> Self | None:
        return None if stop is None else cls.of(stop)


class RouteView(_View):
    """A packet's way through the mesh, as one hearing shows it."""

    meaning: RouteMeaning = Field(
        description='"travelled": it went this way; "ahead": these stops were still to come when it was heard'
    )
    stops: list[StopView]


class HearingView(_View):
    """One observer hearing the packet."""

    source_id: str
    observer: StopView
    route_type: str
    path: list[str] = Field(description="The path as sent: each hop's key prefix")
    snr: float | None
    rssi: float | None
    received_at: int
    raw_hex: str
    route: RouteView

    @classmethod
    def of(cls, hearing: RoutedHearing) -> Self:
        observation, route = hearing.observation, hearing.route
        return cls(
            source_id=observation.source_id,
            observer=StopView.of(route.observer),
            route_type=observation.route_type,
            path=observation.path.split(",") if observation.path else [],
            snr=observation.snr,
            rssi=observation.rssi,
            received_at=observation.received_at_ms,
            raw_hex=observation.raw_hex,
            route=RouteView(meaning=route.meaning, stops=[StopView.of(stop) for stop in route.stops]),
        )


class PacketMessageView(_View):
    """The channel message a packet carried, when one of the keys opened it."""

    sender_name: str | None = Field(description="What the sender calls itself: anyone can claim any name")
    text: str
    sender_timestamp: int = Field(description="Unix seconds by the sender's own clock")


class _PacketFacts(_View):
    """What is true of a packet whoever heard it."""

    hash: str
    type: str
    channel_name: str | None
    message: PacketMessageView | None
    observation_count: int
    first_heard_at: int
    last_heard_at: int


def _packet_facts(packet: MeshPacket, details: dict[str, Any]) -> dict[str, Any]:
    message = details.get("message")
    return {
        "hash": packet.packet_hash,
        "type": packet.payload_type,
        "channel_name": packet.channel_name,
        "message": PacketMessageView(
            sender_name=message["sender_name"], text=message["text"], sender_timestamp=message["timestamp"]
        )
        if message
        else None,
        "observation_count": packet.observation_count,
        "first_heard_at": packet.first_heard_ms,
        "last_heard_at": packet.last_heard_ms,
    }


class PacketView(_PacketFacts):
    """A packet with one hearing of it: a row of the log, or one live event."""

    sender: StopView | None
    destination: StopView | None
    hearing: HearingView

    @classmethod
    def of(cls, logged: LoggedPacket) -> Self:
        [hearing] = logged.hearings
        return cls(
            **_packet_facts(logged.packet, logged.details),
            sender=StopView.of_optional(hearing.route.sender),
            destination=StopView.of_optional(hearing.route.destination),
            hearing=HearingView.of(hearing),
        )


class PacketDetailView(_PacketFacts):
    """A packet with everything known about it."""

    details: dict[str, Any] = Field(description="The decoded payload; its fields depend on the type")
    hearings: list[HearingView] = Field(description="Every hearing, the first first")

    @classmethod
    def of(cls, logged: LoggedPacket) -> Self:
        return cls(
            **_packet_facts(logged.packet, logged.details),
            details=logged.details,
            hearings=[HearingView.of(hearing) for hearing in logged.hearings],
        )


class MessageView(_View):
    """A readable message."""

    id: int
    direction: str
    status: str
    packet_hash: str | None
    channel_name: str | None
    peer_public_key: str | None
    sender_name: str | None
    text: str
    sender_timestamp: int = Field(description="Unix seconds by the sender's own clock")
    recorded_at: int

    @classmethod
    def of(cls, message: MeshMessage) -> Self:
        return cls(
            id=message.id,
            direction=message.direction,
            status=message.status,
            packet_hash=message.packet_hash,
            channel_name=message.channel_name,
            peer_public_key=message.peer_public_key,
            sender_name=message.sender_name,
            text=message.text,
            sender_timestamp=message.sender_timestamp,
            recorded_at=message.recorded_at_ms,
        )
