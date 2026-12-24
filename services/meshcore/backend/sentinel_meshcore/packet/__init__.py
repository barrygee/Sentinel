"""The MeshCore packet decoder: raw bytes off the air to a :class:`~sentinel_meshcore.packet.decoder.DecodedPacket`.

Written from the MeshCore packet format (docs.meshcore.io/packet_format and the
firmware's ``Packet``/``Mesh`` sources). Its input comes from strangers' radios and
brokers, so every field is length-checked and anything malformed raises
:class:`~sentinel_meshcore.packet.reader.MalformedPacketError`.
"""
