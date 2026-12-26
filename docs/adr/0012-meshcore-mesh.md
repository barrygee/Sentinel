# 0012. MeshCore live map: MESH in COMMS, built to run on its own too

Date: 2026-12-24
Status: accepted, in progress. Built in sessions, one PR each: the skeleton (this record), the packet decoder and store, the MQTT source, the topology resolver with its API and live stream, the map layers, the live log, the companion radio, and the standalone app.

## Context

MeshCore is a LoRa mesh: companion radios, repeaters, room servers and sensors pass packets to each other, and every packet carries the path of repeaters it went through. Observers (repeaters or companions that log every packet they hear) publish those packets to MQTT brokers, which is how community sites such as CoreScope draw a live map of a mesh.

The owner wants that live map in Sentinel: packets animated across the map as they hop through the mesh, the repeaters and nodes they pass through, and a live log filtered by sender and receiver that shows each packet's path. Sending and replying to messages comes later. The owner also wants the same map to be usable as an app of its own, without Sentinel.

## Decision

- **MESH is the first layer of COMMS.** It is the first FILTER sub-tab (MESH, then APRS, then REPEATERS), one layer at a time like the others.
- **One self-contained package, two hosts.** The MeshCore code lives in `services/meshcore/`:
    - `backend/sentinel_meshcore/`: the decoder, sources, topology, store, live stream and API. It imports nothing from Sentinel (an import-linter contract enforces this). Its configuration is a `MeshcoreConfig` its host supplies.
    - `frontend/` (`@sentinel/meshcore`): the map layers, log and panels. It depends on Vue, Pinia, MapLibre and `@sentinel/ui` only, and is given its API's base URL.

    Sentinel's COMMS section hosts it: `sentinel_comms.services.mesh` builds the container from the `comms.mesh*` settings and mounts its router under `/api/comms/mesh`, and the COMMS map attaches its layers. The same package also runs alone with `python -m sentinel_meshcore`, serving `/api/mesh` (and, later, its own built frontend).
- **Sources are the operator's own.** These are a companion radio (Bluetooth, USB serial or TCP) and MQTT brokers the operator enters, on the LAN or on the internet. None is built in; see the addendum to [ADR 0011](0011-offgrid-only.md).
- **Messages.** Public-channel text and the channels whose keys the operator holds are decoded. Direct messages to or from the operator's radio come decoded by the radio, and other direct messages stay encrypted.
- **Transmit only through the companion, and only what the operator writes.** Messages are stored with a direction and a delivery status.

- **Packets are kept for the retention setting (24 hours by default), nodes for at least 14 days.** Repeaters advert only every several hours or days, so forgetting them with the packets would empty the map and leave paths without names. The `mesh_*` tables live in the host's database: Sentinel's, or the standalone app's own SQLite file. Channel keys are never written to them.
- **A node exists only once a correctly signed advert is heard.** Forged adverts are stored as packets but never become nodes, and an advert older than the node's last one is ignored.
- **A path is resolved to nodes by distance, and says when it isn't sure.** A path names each repeater by the first one to three bytes of its key. Among the known repeaters that fit, the ones that make the whole path shortest are chosen. A stop is marked ambiguous, with its candidates, unless every other choice makes the path at least 60 km longer. One byte is so little that a repeater nobody has heard advertise also counts as a choice; without that, a third of one-byte hops were confidently wrong when half the repeaters were unknown. Only certain neighbours count towards links. Routes aren't stored: they are worked out on reading, so they improve as nodes advert.
- **Direct packets show where they are going, not where they have been.** Each repeater takes itself off a direct packet's path, so the API marks that route `ahead`; a flooded packet's or a trace's is `travelled`.
- **Broker passwords are write-only.** Settings can be read by any page on the network and are mirrored to `sentinel_config.json`, so `comms.meshBrokers` holds everything but the password and refuses one. Passwords are saved through `PUT /api/comms/mesh/brokers/{id}/password` into the package's own `mesh_broker_credentials` table, and the status reports only whether one is set. Each belongs to the address it was entered for: a broker pointed somewhere else needs its password entered again.
- **MQTT is receive-only.** Sentinel subscribes and never publishes. Retained messages and packets an observer sent itself (`direction: tx`) are ignored, since neither was heard now.
- **The companion radio is only listened to, but for the operator's messages.** Sentinel holds the one connection a companion allows, reads its name, position, contacts and channels, and listens to every packet it logs. Apart from sending a message, it gives the radio queries and two settings, neither of which goes on the air: the location the operator types, and the scope for a channel's messages. The scope is given just before a message and taken back after it, because the radio has one for everything it sends. The radio's own position places it on the map, not Sentinel's location.
- **Sending needs a login of its own.** Sentinel has no accounts, so anyone who can open it could otherwise transmit in the operator's name. One username and password, chosen by the operator, guard sending only; there are no default ones, and none set means sending is off. A browser signs in once (`POST /api/comms/mesh/sending/sign-in`) and keeps a token in an `HttpOnly`, `SameSite=Strict` cookie. The token is signed with the password's salted scrypt hash (`mesh_sending_login`), so a new password ends every token and none needs storing. After five wrong tries nobody can sign in for five minutes. `sentinel reset-transmit-login` removes a forgotten one.
- **No retries, and an honest status.** A message is transmitted once. A direct one is confirmed by the other node; a channel one can only be heard coming back from a repeater, which ties the packet to the stored message. When the radio doesn't answer, the message is marked as perhaps sent.
- **One queue to the radio.** The radio's answers don't say which command they belong to, so sending and reading take turns.
- **Messages keep to half the band's duty cycle.** The estimate is made from the radio's own settings and the messages stored in the last hour, so a restart doesn't reset it.
- **Packets too long for the radio's log come from its decoded copy.** The radio doesn't log packets over about 169 bytes, but still hands over the message. Such a message is stored on its own; one that was logged too is stored once.
- **Reading messages is a choice.** A message read from the radio is gone from it, so the operator's phone never gets it. `readMessages` turns that off, and `enabled: false` frees the radio for the phone.
- **The Bluetooth PIN is write-only too.** It is saved through `PUT /api/comms/mesh/companion/pin` for the radio it was entered for, and `comms.meshCompanion` refuses one. On Linux Sentinel answers the pairing with it. macOS allows no app to do so and asks in a window of its own, so there Settings shows no PIN field.
- **macOS is asked for Bluetooth permission from a child process.** macOS kills a program that uses Bluetooth when the app that started it doesn't declare that it does. That must not take Sentinel down, so a short-lived child asks first, and the answer decides whether Sentinel goes on.

## Consequences

- MESH shows nothing until the operator sets a source. Until then, choosing it shows the no-source card.
- The package boundary costs some duplication. The standalone frontend needs its own small map shell, and Sentinel's theme tokens reach the package only as CSS custom properties.
- New Python dependencies arrive with the sessions that need them: `meshcore` (companion radio), `aiomqtt` (MQTT) and `cryptography` (channel decryption, advert signatures).
