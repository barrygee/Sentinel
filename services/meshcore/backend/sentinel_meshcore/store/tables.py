"""The MeshCore tables.

They hang off their own declarative base rather than the host's, so the package
runs without Sentinel; inside Sentinel they are created in its database, next to
COMMS's tables, hence the ``mesh_`` prefix. Times are Unix milliseconds, keys and
hashes lower-case hex.
"""

from __future__ import annotations

from sqlalchemy import Index, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class MeshBase(DeclarativeBase):
    """Declarative base of the MeshCore tables."""


class MeshNode(MeshBase):
    """A node that has announced itself with a correctly signed advert."""

    __tablename__ = "mesh_nodes"

    public_key: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str | None]
    role: Mapped[str]  # NodeRole, lower case
    latitude: Mapped[float | None]
    longitude: Mapped[float | None]
    # Unix seconds by the node's own clock: only orders its adverts, never shown as a time heard.
    advert_timestamp: Mapped[int]
    first_heard_ms: Mapped[int]
    last_heard_ms: Mapped[int] = mapped_column(index=True)


class MeshPacket(MeshBase):
    """A packet, once, however many observers heard it."""

    __tablename__ = "mesh_packets"

    packet_hash: Mapped[str] = mapped_column(primary_key=True)
    payload_type: Mapped[str] = mapped_column(index=True)  # PayloadType, lower case
    # Who sent it and who it is for, as far as the packet says: a whole public key
    # (adverts, anonymous requests) or only its first byte.
    source_key: Mapped[str | None] = mapped_column(index=True)
    destination_key: Mapped[str | None] = mapped_column(index=True)
    channel_name: Mapped[str | None]  # set when one of the channel keys opened it
    details: Mapped[str]  # JSON: the decoded payload
    observation_count: Mapped[int]
    first_heard_ms: Mapped[int]
    last_heard_ms: Mapped[int] = mapped_column(index=True)


class MeshObservation(MeshBase):
    """One observer hearing one packet over one path."""

    __tablename__ = "mesh_observations"
    __table_args__ = (
        # The same hearing can arrive twice, through two brokers.
        UniqueConstraint("packet_hash", "observer_key", "path"),
        Index("ix_mesh_observations_observer_key", "observer_key"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    packet_hash: Mapped[str]
    observer_key: Mapped[str]
    source_id: Mapped[str]
    route_type: Mapped[str]  # RouteType, lower case: says whether the path was travelled or is still to come
    path: Mapped[str]  # hop prefixes joined with ","; empty when heard straight from the sender
    snr: Mapped[float | None]
    rssi: Mapped[float | None]
    raw_hex: Mapped[str]
    received_at_ms: Mapped[int]


class MeshLink(MeshBase):
    """Traffic between two neighbouring nodes. Filled by the topology resolver."""

    __tablename__ = "mesh_links"

    from_public_key: Mapped[str] = mapped_column(primary_key=True)
    to_public_key: Mapped[str] = mapped_column(primary_key=True)
    packet_count: Mapped[int]
    first_heard_ms: Mapped[int]
    last_heard_ms: Mapped[int] = mapped_column(index=True)


class MeshChannel(MeshBase):
    """A group channel heard on the mesh. Its key is never stored here."""

    __tablename__ = "mesh_channels"

    channel_hash: Mapped[str] = mapped_column(primary_key=True)
    # Empty for traffic no key opens: different channels can share a hash, so those can't be told apart.
    name: Mapped[str] = mapped_column(primary_key=True)
    packet_count: Mapped[int]
    first_heard_ms: Mapped[int]
    last_heard_ms: Mapped[int] = mapped_column(index=True)


class MeshMessage(MeshBase):
    """A readable message, on a channel or direct, heard or sent from here."""

    __tablename__ = "mesh_messages"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    direction: Mapped[str]  # "in" or "out"
    # "received" for one that came in. One sent from here is "queued", then "sent", "failed" or
    # "unknown" (the radio never said), and "acked" once the other node confirms a direct one.
    status: Mapped[str]
    # The packet it was heard in. Empty for one the companion radio hands over decoded, and for
    # one sent from here unless a repeater was heard passing it on.
    packet_hash: Mapped[str | None] = mapped_column(unique=True)
    channel_name: Mapped[str | None]  # set for a channel message
    peer_public_key: Mapped[str | None]  # set for a direct message: the other node
    sender_name: Mapped[str | None]  # what the sender calls itself; unverified on channels
    text: Mapped[str]
    sender_timestamp: Mapped[int]  # Unix seconds by the sender's own clock
    recorded_at_ms: Mapped[int] = mapped_column(index=True)


class MeshSendingLogin(MeshBase):
    """The username and salted password hash a browser signs in with to send. At most one row; none means sending is off."""

    __tablename__ = "mesh_sending_login"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str]
    salt: Mapped[str]
    password_hash: Mapped[str]


class MeshRadio(MeshBase):
    """A companion radio that has been connected, as it last described itself."""

    __tablename__ = "mesh_radios"

    public_key: Mapped[str] = mapped_column(primary_key=True)
    name: Mapped[str]
    transport: Mapped[str]  # as in CompanionConfig.transport
    latitude: Mapped[float | None]
    longitude: Mapped[float | None]
    shares_location: Mapped[bool]
    last_connected_ms: Mapped[int]


class MeshScope(MeshBase):
    """A scope the operator added, for channels to choose from."""

    __tablename__ = "mesh_scopes"

    name: Mapped[str] = mapped_column(primary_key=True)  # without the "#"


class MeshChannelScope(MeshBase):
    """The scope a channel's messages are limited to. No row means the radio's own."""

    __tablename__ = "mesh_channel_scopes"

    channel_id: Mapped[str] = mapped_column(primary_key=True)  # a hash of the channel's key
    scope: Mapped[str]


class MeshBrokerCredential(MeshBase):
    """An MQTT broker's password, or the companion radio's Bluetooth PIN. Kept out of the host's settings, which are readable and exported."""

    __tablename__ = "mesh_broker_credentials"

    # SourceConfig.password_id: a broker's id, or the companion's.
    broker_id: Mapped[str] = mapped_column(primary_key=True)
    # The address it was entered for (SourceConfig.address): it is never sent anywhere else.
    address: Mapped[str]
    password: Mapped[str]
