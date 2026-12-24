# @sentinel/meshcore

The MeshCore live map's UI ([ADR 0012](../../../docs/adr/0012-meshcore-mesh.md)): map layers, the live log and its panels. It works with the backend package `sentinel_meshcore` (`../backend/`).

It depends only on Vue, Pinia, MapLibre and `@sentinel/ui`, never on Sentinel's shell, so it runs in two hosts:

- **Sentinel**, as the MESH layer of COMMS (`services/sections/comms/frontend`), with its API under `/api/comms/mesh`.
- **On its own**, in the standalone app (added in a later change), with its API under `/api/mesh`.

Every API call goes through `createMeshApi(baseUrl)` (`src/api/meshApi.ts`), so the host chooses the base URL. Colours come from CSS custom properties (`--mesh-*`) with fallbacks. Sentinel's COMMS section maps its theme tokens onto them, and the standalone app sets its own.

| Folder             | Holds                                                     |
| ------------------ | --------------------------------------------------------- |
| `src/api/`         | The API client and its types                              |
| `src/composables/` | `useMeshStatus`: the sources' status, polled while wanted |
| `src/log/`         | `MeshLiveLog`: the live packet log                        |
