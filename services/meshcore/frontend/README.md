# @sentinel/meshcore

The MeshCore live map's UI ([ADR 0012](../../../docs/adr/0012-meshcore-mesh.md)): map layers, the live log and its panels. It works with the backend package `sentinel_meshcore` (`../backend/`).

It depends only on Vue, Pinia, MapLibre and `@sentinel/ui`, never on Sentinel's shell, so it runs in two hosts:

- **Sentinel**, as the MESH layer of COMMS (`services/sections/comms/frontend`), with its API under `/api/comms/mesh`.
- **On its own**, in the standalone app (added in a later change), with its API under `/api/mesh`.

Every API call goes through `createMeshApi(baseUrl)` (`src/api/meshApi.ts`), so the host chooses the base URL. Colours come from CSS custom properties (`--mesh-*`) with fallbacks. Sentinel's COMMS section maps its theme tokens onto them, and the standalone app sets its own.

| Folder                       | Holds                                                                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/api/`                   | The API client, its types, and the live stream (`openMeshLiveStream`)                                                                                              |
| `src/stores/`                | `useMeshStore`: the nodes, links and counts, and what the operator chose to see. `useMeshLogStore`: the log's packets, filters, time window and pause              |
| `src/composables/`           | `useMeshStatus` polls the sources' status, `useMeshFeed` keeps the store live, `useMeshPacketLog` fills the log, `useMeshMapLayers` draws it all on the host's map |
| `src/map/`                   | The map layers (nodes, links, live packets), their symbols and their colours                                                                                       |
| `src/legend/`, `src/status/` | The legend with its layer switches, and the mesh's figures                                                                                                         |
| `src/log/`                   | `MeshLiveLog`: packets with their paths, filters, details and Replay                                                                                               |
| `src/nodes/`                 | The node list, shown in the same log                                                                                                                               |
| `src/MeshPane.vue`           | A headed pane for a host's side panel                                                                                                                              |

A host calls `useMeshFeed(api, active)` and `useMeshMapLayers({ visible, ground })`, passes each map style load to `onStyleLoaded`, and shows `MeshLiveLog`, whose fold-out legend says what the symbols mean, in a panel. `ground` is the kind of basemap on screen (`dark`, `bright` or `night`): MapLibre can't read CSS variables, so the colours drawn on the map are in `src/map/meshPalette.ts`. Packets differ by shape as well as colour, and nodes by shape alone.

The log is the map's text equivalent. Its filters and pause also apply to the packets drawn on the map, by the same rules as `GET <base>/packets` (`src/log/packetFilter.ts` must stay in step with `packet_log.py`). Replay and "Show on map" reach the map through `useMeshStore().requestOnMap`. A host whose panels can cover its map passes `coveredEdges` to `useMeshMapLayers`, and can listen with `onMapRequest` to uncover it.
