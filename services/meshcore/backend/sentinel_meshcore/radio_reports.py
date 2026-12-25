"""What a companion radio tells us beyond the packets it hears."""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol

from sentinel_meshcore.observation import PacketObservation
from sentinel_meshcore.packet.channels import ChannelKey
from sentinel_meshcore.reported_node import ReportedNode
from sentinel_meshcore.store.mesh_store import RecordedPacket


@dataclass(frozen=True)
class ReportedMessage:
    """A message the radio decoded: on one of its channels, or sent to it directly."""

    text: str
    # Unix seconds by the sender's own clock.
    sender_timestamp: int
    # The channel, for a channel message; its text then starts with the sender's name.
    channel: ChannelKey | None = None
    # The start of the other node's public key, for a direct message.
    peer_key_prefix: str | None = None
    # In a room, the start of the key of whoever wrote it.
    author_key_prefix: str | None = None


class RadioListener(Protocol):
    """Takes everything a companion radio reports."""

    async def ingest(self, observation: PacketObservation) -> RecordedPacket | None:
        """Take a packet it heard."""

    async def learn_nodes(self, nodes: Sequence[ReportedNode]) -> None:
        """Take the nodes it knows."""

    def learn_channels(self, channels: Sequence[ChannelKey]) -> None:
        """Take the channels it can read, in place of any it gave before."""

    async def take_message(self, message: ReportedMessage) -> None:
        """Take a message it decoded."""

    async def message_delivered(self, message_id: int) -> None:
        """A direct message sent from here was confirmed by the node it was for."""
