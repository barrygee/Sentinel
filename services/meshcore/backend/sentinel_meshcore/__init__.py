"""MeshCore live map: packets, nodes and the paths packets take through a MeshCore mesh.

A self-contained package (ADR 0012). It imports nothing from Sentinel, so it can
be hosted two ways:

- inside Sentinel's COMMS section, which builds a :class:`~sentinel_meshcore.container.MeshcoreContainer`
  from its settings and mounts :func:`~sentinel_meshcore.api.router.create_meshcore_router`
  under ``/api/comms/mesh``;
- on its own, ``python -m sentinel_meshcore`` (:mod:`sentinel_meshcore.standalone`).

The host supplies the configuration (:class:`~sentinel_meshcore.config.MeshcoreConfig`);
this package never reads a host's settings store itself.
"""
