# Event bus and security

Sections never import each other: they talk over the event bus (`backend/platform/bus.py`) and HTTP. Every section and the radio hub run in the one main process, so events stay in it; only SDR Manager and the decoders call the app, over HTTP, each with its own credential.

## Event bus

- `publish(subject, payload)`: every matching handler runs and is awaited, in the order it subscribed, before `publish` returns.
- `subscribe(pattern, handler)`: `*` matches one part, `>` the rest.
- `request(subject, payload)`: the one responder for the subject answers. With none (a component left out by `SENTINEL_COMPONENTS`) it raises `LookupError`, so callers treat it like a part that is down.

Rules:

- **Low-rate control events only.** Never FFT, IQ or PCM.
- Replies are plain dicts, never exceptions, so a caller reads every outcome the same way.
- A handler that raises is logged and the rest still run, unless the publisher passes `raise_errors=True`.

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

## Security

No user logins: anyone who reaches :8080 can use Sentinel, so keep it on a trusted network.

| Crossing | Protected by |
|---|---|
| Browser → the app's :8080/:8444 | Your network; `/internal/…` refused; the request guard (below) |
| SDR Manager → core internal routes (127.0.0.1:8081) | Its own token, `Authorization: Bearer` |
| Decoder → radio hub | Its own token, `X-Decode-Secret` |
| Anyone → an SDR host's SDR Manager (:8000) | Its console password (a session cookie, `sdr_manager_session`); `/api/v1/sdrs` lists **public** dongles without one, by design |
| sdr-manager-remote → this computer's SDR Manager | Its own service token, `Authorization: Bearer`, checked by hash; only `sdr-manager-remote` may use it |
| Anyone → a dongle's `rtl_tcp` port | Nothing: keep SDR hosts on a trusted network, behind a firewall |

- `backend/scripts/native_credentials.py` writes the credentials into the data folder's `credentials/` on every start of the app, only what is missing: one CA, the HTTPS certificates, a token for each caller (the app, sdr-manager-remote, sdr-manager-local, each decoder kind) and `accepted-callers.json`, which holds only **SHA-256 hashes** of the tokens. Every process runs as the same user, so each folder is 0700 and each file 0600. To replace one, delete its folder and `sudo sentinel restart`.
- `backend/platform/service_access.py` says what each caller may do: register itself; `sdr` fetches IQ captures; decoders act as their own kind only.
- Guards (`backend/core/internal_auth.py`): 503 no caller list, 401 unknown token, 403 not allowed.
- **A new decoder kind** needs a row in `service_access.py` and its program in `sentinel_app/decoders.py`.
- `sdr-manager-local` runs as the service account, with USB access from the udev rule `install.sh` writes (Linux).
- The hotspot can't change Wi-Fi until switched on (**ALLOW CHANGES** or `SDR_MANAGER_LOCAL_HOTSPOT_CONTROL_ENABLED`), nor while there is no console password.

### Request guard

Every FastAPI process (the main app and SDR Manager) runs [fastapi-guard](https://github.com/Guard-Core/fastapi-guard) plus an access layer of Sentinel's own ([ADR 0008](../adr/0008-request-guard.md), operator guide [Request guard](../security-guard.md)). The code is in `backend/platform/security/` and the policy in `backend/security/guard-policy.json`.

*Figure: A request passes the front door, fastapi-guard, then the access layer, then the route's own credential check.*

```mermaid
flowchart LR
    client["client"] --> door["front door<br/>(per-listener path rules, body cap)"]
    door --> guard["fastapi-guard<br/>bans · limits · detection · headers"]
    guard --> access["access layer<br/>route rule → caller class, else 404"]
    access --> route["route<br/>require_caller / require_decoder"]
```

- `install_request_guard(app, service_name=…)` is the one call, made by `create_core_app()` and `create_service()`. At startup it checks every route (mounts included) against `route_rules`, applies each group's fastapi-guard decorators, then warms fastapi-guard before the app's own lifecycles.
- **Order matters.** The access layer sits inside fastapi-guard, so it uses fastapi-guard's resolved client address and its 404s feed the `status:404` ban rule. It runs before routing, so a refused caller never sees a route's 401.
- **Caller classes** (`access.py`): `page`, `browser` (LAN + `Sec-Fetch-Site`, or a same-host `Origin`), `internal`, `service` (+ `Authorization`), `decoder` (+ `X-Decode-Secret`), `peer`, `operator`. Presence of a credential header is all it checks; the route still verifies the credential.
- **WebSockets** skip fastapi-guard's HTTP middleware, so the access layer also runs fastapi-guard's WebSocket checks before `accept()`.
- **Bans and rate limits** live in each process's memory; a restart clears them.
- **A new route** needs a rule (`route_rules`), then `python -m backend.scripts.guard_policy_artifacts` to regenerate the [access matrix](../reference/api-access-matrix.md). A process with an unclassified route won't start.

In the browser:

- Core sets the CSP on `index.html` (`backend/core/spa_csp.py`), allowing its inline boot scripts by hash. It keeps `blob:` and `'unsafe-eval'` for SDR audio.
- Remotes load only from same-origin `/remotes/<id>/`.
- The getting-started guide renders with markdown-it (`html: false`) then DOMPurify.

Every route validates input at the edge (Pydantic, bounds, allow-lists); queries go through SQLAlchemy. Add a test proving bad input is refused.

### Outbound requests

Sentinel reads no third-party live feed ([ADR 0011](../adr/0011-offgrid-only.md)). At run time it makes outbound requests only to:

- the operator's own hosts: SDR hosts, other Sentinels, a readsb/tar1090, KISS TNC or MeshCore companion radio on the LAN;
- the MeshCore MQTT brokers the operator adds under Settings › COMMS › MESH, on the LAN or the internet (none is built in; Sentinel only subscribes);
- the TLE source of a category, when the operator presses **UPDATE TLE** (checked first: [Data source URLs](../security-guard.md#data-source-urls));
- the ukrepeater.net export, when the operator presses **UPDATE NOW** in Settings › COMMS;
- the map source, while an offline-map download runs;
- a request-guard feature the operator switches on that says it needs internet ([Optional features](../security-guard.md#optional-features)).

`tests/backend/test_no_third_party_feed_hosts.py` fails if a removed feed host appears in runtime code again.
