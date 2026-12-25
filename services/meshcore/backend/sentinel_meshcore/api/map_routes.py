"""What is on the map: the nodes, and the links packets pass over."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query
from pydantic import BaseModel

from sentinel_meshcore.api.parameters import SinceMs
from sentinel_meshcore.container import MeshcoreContainer
from sentinel_meshcore.views import LinkView, NodeView


class NodesResponse(BaseModel):
    """Every known node, latest heard first."""

    nodes: list[NodeView]


class LinksResponse(BaseModel):
    """Links between nodes, busiest first."""

    links: list[LinkView]


def create_map_router(container: MeshcoreContainer) -> APIRouter:
    """Build the routes for the map's still picture."""
    router = APIRouter()

    @router.get("/nodes", response_model=NodesResponse)
    async def list_nodes() -> NodesResponse:
        """Every node that has announced itself, with or without a position."""
        last_linked = await container.reader.last_linked_ms()
        return NodesResponse(
            nodes=[NodeView.of(node, last_linked.get(node.public_key, 0)) for node in await container.reader.nodes()]
        )

    @router.get("/links", response_model=LinksResponse)
    async def list_links(since: SinceMs = None, limit: Annotated[int, Query(ge=1, le=10_000)] = 2_000) -> LinksResponse:
        """The links packets certainly passed over, for the heat layer.

        ``packetCount`` covers the link's whole life; ``since`` only leaves out
        links not used since then.
        """
        return LinksResponse(links=[LinkView.of(link) for link in await container.reader.links(since, limit)])

    return router
