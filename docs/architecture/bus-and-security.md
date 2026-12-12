# Event bus and security

Sections never import each other: they talk over the event bus (`backend/platform/bus.py`) and HTTP. Every process proves who it is with its own credential. In Docker the bus is carried between services by NATS; installed natively every section is in the one main process, so events stay in it (`NATS_URL` is empty) and only SDR Manager and the decoders call the app, over HTTP.

## Event bus

- `publish(subject, payload)`: every local handler runs and is awaited, then, in Docker, it goes to NATS.
- `subscribe(pattern, handler)`: `*` matches one part, `>` the rest.
- `request(subject, payload)`: a local responder answers, else it crosses NATS and replies on `_INBOX.<user>`.

*Figure: A publish runs local handlers first, then reaches other processes through NATS.*

```mermaid
flowchart TB
    pub["radio: publish<br/>decode.aprs.3"] --> local["local handlers"]
    pub --> nats(("NATS"))
    nats --> land["land: decode.aprs.*"]
    req["sea: request<br/>hub.decode.ais.start"] --> nats
    nats --> resp["radio: responder"]
    resp -- "reply on _INBOX.sea" --> nats
```

Rules:

- **Low-rate control events only.** Never FFT, IQ or PCM.
- Payloads are JSON; the `db` session is stripped and re-injected, so handlers keep their signature.
- A remote exception arrives as `RemoteHandlerError`.
- `no_echo` is on: local handlers already ran. Removing it handles every event twice.
- A missing broker never blocks start-up or a publish.

| Subject | From | Means |
|---|---|---|
| `settings.changed.<ns>` | core | A setting changed |
| `registry.changed` | core | A service came, went, or changed availability |
| `notifications.raise` | a section | Store and push an alert |
| `decode.<kind>.<radioId>` | radio hub | A decoder heard something |
| `hub.decode.<kind>.{start,stop,status}` | a section | Control a decoder |
| `sdr-manager.remote.…` | air, radio hub | Reserve an SDR host's dongle, receiver location (air); host snapshot (radio hub) |
| `sdr-manager.claims.{granted,released}` | sdr-manager-remote | A dongle was claimed (a request: the radio hub acknowledges before the claim's retune) or given back; the hub leaves a claimed dongle alone |
| `hub.iq-capture.{locate,list,discard}` | sdr | IQ capture hand-over |
| `air.squawk.changed` | air | A squawk changed |

**Adding a subject:** add it to the user's row in `backend/platform/nats_permissions.py`, `docker compose up -d`, then `docker compose restart nats`. (Natively nothing more is needed: the event never leaves the process.) Otherwise the broker refuses it (`permissions violation`).

## Security

No user logins: anyone who reaches :8080 can use Sentinel, so keep it on a trusted network.

| Crossing | Protected by |
|---|---|
| Browser → gateway (Docker) or the app's :8080/:8444 (native) | Your network; `/internal/…` refused; the request guard (below) |
| Service → core internal routes | Its own token, `Authorization: Bearer` |
| Decoder → radio hub | Its own token, `X-Decode-Secret` |
| Anything → NATS (Docker) | TLS with the install's own CA, one NATS user each |
| Anyone → an SDR host's SDR Manager (:8000) | Its console password (a session cookie, `sdr_manager_session`); `/api/v1/sdrs` lists **public** dongles without one, by design |
| sdr-manager-remote → this computer's SDR Manager | Its own service token, `Authorization: Bearer`, checked by hash; only `sdr-manager-remote` may use it |
| Anyone → a dongle's `rtl_tcp` port | Nothing: keep SDR hosts on a trusted network, behind a firewall |

- `service-credentials` creates, on every `up` and only what is missing: a CA, TLS certs, per-caller tokens and NATS logins, and `accepted-callers.json` for core and the hub holding only **SHA-256 hashes**.
- Each container mounts only `credentials/<caller>/`. To replace one, delete its folder and `docker compose up -d`.
- Natively, `backend/scripts/native_credentials.py` writes the same kind of files into the data folder's `credentials/` on every start of the app: one CA, the HTTPS certificates, a token for each native caller (the app, sdr-manager-remote, sdr-manager-local, each decoder kind) and `accepted-callers.json`. Every native process runs as the same user, so each folder is 0700 and each file 0600. To replace one, delete its folder and `sudo sentinel restart`.
- `backend/platform/service_access.py` says what each caller may do: register itself; `sea` reads the AISStream key; `sdr` fetches IQ captures; decoders act as their own kind only.
- Guards (`backend/core/internal_auth.py`): 503 no caller list, 401 unknown token, 403 not allowed.
- **A new service or decoder kind** needs a row in both tables and a credentials mount.
- Natively, `sdr-manager-local` runs as the service account, with USB access from the udev rule `install.sh` writes. In Docker, `sdr-manager-local` is the one privileged container (root, host network, USB), only with its profile. On a Mac, `service-credentials` copies its credentials to `./sdr-manager-local-credentials/` (mode 0700) when `SDR_MANAGER_LOCAL_NATIVE=1`.
- The hotspot can't change Wi-Fi until switched on (**ALLOW CHANGES** or `SDR_MANAGER_LOCAL_HOTSPOT_CONTROL_ENABLED`), nor while there is no console password.

### Request guard

Every FastAPI process runs [fastapi-guard](https://github.com/Guard-Core/fastapi-guard) plus an access layer of Sentinel's own ([ADR 0008](../adr/0008-request-guard.md), operator guide [Request guard](../security-guard.md)). The code is in `backend/platform/security/` and the policy in `backend/security/guard-policy.json`.

*Figure: A request passes fastapi-guard, then the access layer, then the route's own credential check.*

```mermaid
flowchart LR
    client["client"] --> gw["gateway<br/>(fixed address, X-Forwarded-For)"]
    gw --> guard["fastapi-guard<br/>bans · limits · detection · headers"]
    guard --> access["access layer<br/>route rule → caller class, else 404"]
    access --> route["route<br/>require_caller / require_decoder"]
    guard <--> redis[("redis<br/>shared state")]
```

- `install_request_guard(app, service_name=…)` is the one call, made by `create_core_app()` and `create_service()`. At startup it checks every route (mounts included) against `route_rules`, applies each group's fastapi-guard decorators, then warms fastapi-guard before the app's own lifecycles.
- **Order matters.** The access layer sits inside fastapi-guard, so it uses fastapi-guard's resolved client address and its 404s feed the `status:404` ban rule. It runs before routing, so a refused caller never sees a route's 401.
- **Caller classes** (`access.py`): `page`, `browser` (LAN + `Sec-Fetch-Site`, or a same-host `Origin`), `internal`, `service` (+ `Authorization`), `decoder` (+ `X-Decode-Secret`), `peer`, `operator`. Presence of a credential header is all it checks; the route still verifies the credential.
- **WebSockets** skip fastapi-guard's HTTP middleware, so the access layer also runs fastapi-guard's WebSocket checks before `accept()`.
- **Fail-open:** fastapi-guard's behaviour tracker raises when Redis is down; `fail_open.py` makes it count nothing instead, matching `redis_fail_open`.
- **A new route** needs a rule (`route_rules`), then `python -m backend.scripts.guard_policy_artifacts` to regenerate the [access matrix](../reference/api-access-matrix.md). A process with an unclassified route won't start.

In the browser:

- Core sets the CSP on `index.html` (`backend/core/spa_csp.py`), allowing its inline boot scripts by hash. It keeps `blob:` and `'unsafe-eval'` for SDR audio.
- Remotes load only from same-origin `/remotes/<id>/`.
- The getting-started guide renders with markdown-it (`html: false`) then DOMPurify.

Every route validates input at the edge (Pydantic, bounds, allow-lists); queries go through SQLAlchemy. Add a test proving bad input is refused.
