# API access matrix

Who may call each route of each Sentinel service, and which protection group
it is in. **Generated** from the platform's `sentinel/backend/security/guard-policy.json` and the
services' real apps by `scripts/api_access_matrix.py`: edit the
policy, then regenerate; CI fails while this page is stale.

Caller classes and groups are explained in [the request guard guide](https://github.com/barrygee/sentinel-platform/blob/main/docs/security-guard.md).
A caller outside a route's classes gets a 404, as for a route that doesn't exist.

## core (`app`)

Profile `core`.

| Method | Path | Who may call | Group | What it is |
| --- | --- | --- | --- | --- |
| GET | `/internal/security/status` | `service` | `internal` | Guard status: GET it with a service credential (or use the CLI). |
| GET | `/api/openapi.json` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/docs` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/docs/oauth2-redirect` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/redoc` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/air/messages` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| GET | `/api/air/messages/stream` | `browser` | `streams` | Notifications: the SSE stream, opened once per tab. |
| POST | `/api/air/messages` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| DELETE | `/api/air/messages/{msg_id}` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| DELETE | `/api/air/messages` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| GET | `/api/settings` | `browser`, `internal` | `default` | Settings: the SPA, and every section through the settings client (no credential). |
| GET | `/api/settings/config/preview` | `browser` | `default` | Config file preview and the live file's status (which visible tabs poll every 5 s). |
| POST | `/api/settings/config/upload` | `browser` | `config_upload` | Config file upload (Settings › Upload). |
| GET | `/api/settings/config/file-status` | `browser` | `default` | Config file preview and the live file's status (which visible tabs poll every 5 s). |
| GET | `/api/settings/{namespace}` | `browser`, `internal` | `default` | Settings: the SPA, and every section through the settings client (no credential). |
| PUT | `/api/settings/{namespace}/{key}` | `browser`, `internal` | `settings_write` | Writing a setting: the SPA, and sections through the settings client. |
| DELETE | `/api/settings/{namespace}/{key}` | `browser`, `internal` | `body_free_action` | Resetting a setting to its default (no body). |
| GET | `/api/offline-map/basemap/{zoom}/{tile_x}/{tile_y}` | `browser` | `map_tiles` | Offline map tiles, and the live preview tiles the Offline Maps area map shows (MapLibre fetches them from the page). |
| GET | `/api/offline-map/preview/{zoom}/{tile_x}/{tile_y}` | `browser` | `map_tiles` | Offline map tiles, and the live preview tiles the Offline Maps area map shows (MapLibre fetches them from the page). |
| GET | `/api/offline-map/status` | `browser` | `default` | Offline map status and regions (polled every 1.5 s during a download). |
| POST | `/api/offline-map/estimate` | `browser` | `expensive_jobs` | Offline map downloads: estimating, starting and deleting a region. |
| POST | `/api/offline-map/regions` | `browser` | `expensive_jobs` | Offline map downloads: estimating, starting and deleting a region. |
| GET | `/api/offline-map/regions` | `browser` | `default` | Offline map status and regions (polled every 1.5 s during a download). |
| GET | `/api/offline-map/regions/{region_id}` | `browser` | `default` | Offline map status and regions (polled every 1.5 s during a download). |
| DELETE | `/api/offline-map/regions/{region_id}` | `browser` | `expensive_jobs` | Offline map downloads: estimating, starting and deleting a region. |
| GET | `/api/app/sections` | `browser` | `default` | The shell's boot data: sections, docs deployment, app mode. |
| GET | `/api/app/docs` | `browser` | `default` | The shell's boot data: sections, docs deployment, app mode. |
| GET | `/api/app/mode` | `browser` | `default` | The shell's boot data: sections, docs deployment, app mode. |
| GET | `/api/app/certificate-authority` | `browser` | `default` | This deployment's certificate authority (public by nature), so each device can trust the page over HTTPS. Opened from the Settings card or typed into a phone's browser. |
| GET | `/api/app/certificate-authority.crt` | `browser` | `default` | This deployment's certificate authority (public by nature), so each device can trust the page over HTTPS. Opened from the Settings card or typed into a phone's browser. |
| POST | `/internal/registry/register` | `service` | `internal` | Service registration and discovery (every service; sdr-manager-remote discovers sdr-manager-local). |
| GET | `/internal/registry/services` | `service` | `internal` | Service registration and discovery (every service; sdr-manager-remote discovers sdr-manager-local). |
| GET | `/health` | `internal`, `operator` | `health` | Health probes: this machine (loopback), core's registry probes (internal), the operator. |
| GET | `/favicon.ico` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/assets/**` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/fonts/**` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/spa-assets/**` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/remotes/{remote_path:path}` | `page` | `spa_shell` | Section UI remotes (Module Federation), served by each section; core answers 404. |
| GET | `/{full_path:path}` | `page` | `spa_shell` | The SPA shell for every client-side route (vue-router). Last: it matches every GET. |

## SDR Manager, this machine (`sdr-manager-local`)

Profile `sdr_manager_local`.

| Method | Path | Who may call | Group | What it is |
| --- | --- | --- | --- | --- |
| GET | `/internal/security/status` | `service` | `internal` | Guard status: GET it with a service credential (or use the CLI). |
| GET | `/health` | `internal`, `operator` | `health` | Health probes: this machine (loopback), core's registry probes (internal), the operator. |
| GET | `/remotes/sdr-manager-local/**` | `page` | `spa_shell` | Section UI remotes (Module Federation), served by each section; core answers 404. |
| GET | `/api/sdr-manager/local/openapi.json` | `peer`, `operator` | `default` | SDR Manager (this machine): its API schema, published for managers built against it. |
| GET | `/api/sdr-manager/local/health` | `browser`, `peer`, `internal`, `operator` | `health` | SDR Manager (this machine): health, at both mounts (the main app's proxy prefix and other machines'). |
| GET | `/api/sdr-manager/local/auth/state` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| POST | `/api/sdr-manager/local/auth/login` | `browser`, `peer`, `internal` | `console_login` | SDR Manager (this machine): console sign-in and password change. |
| POST | `/api/sdr-manager/local/auth/logout` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/sdr-manager/local/auth/password` | `browser`, `peer`, `internal` | `console_login` | SDR Manager (this machine): console sign-in and password change. |
| GET | `/api/sdr-manager/local/status` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdr-manager/local/events` | `browser`, `peer`, `internal` | `streams` | SDR Manager (this machine): its event stream. |
| GET | `/api/sdr-manager/local/devices` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| PATCH | `/api/sdr-manager/local/devices/{device_id}` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/sdr-manager/local/devices/{device_id}` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/sdr-manager/local/devices/{device_id}/serial` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/sdr-manager/local/devices/{device_id}/reservation` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| POST | `/api/sdr-manager/local/devices/{device_id}/reservation` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/sdr-manager/local/devices/{device_id}/reservation` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/sdr-manager/local/v1/sdrs` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdr-manager/local/sdrs` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdr-manager/local/hotspot` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdr-manager/local/hotspot/interfaces` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdr-manager/local/hotspot/clients` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| PUT | `/api/sdr-manager/local/hotspot` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/sdr-manager/local/hotspot/enable` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/sdr-manager/local/hotspot/disable` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/sdr-manager/local/hotspot/clients/{mac_address}` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/sdr-manager/local/hotspot/confirm` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/sdr-manager/local/hotspot` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| PUT | `/api/sdr-manager/local/hotspot/control` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/sdr-manager/local/config` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdr-manager/local/config/download` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| POST | `/api/sdr-manager/local/config` | `browser`, `peer`, `internal` | `data_file_upload` | SDR Manager (this machine): importing a config. |
| GET | `/api/sdr-manager/local/private-access` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| PUT | `/api/sdr-manager/local/private-access` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/sdr-manager/local/tls/certificate-authority` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/openapi.json` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/health` | `browser`, `peer`, `internal`, `operator` | `health` | SDR Manager (this machine): health, at both mounts (the main app's proxy prefix and other machines'). |
| GET | `/api/auth/state` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| POST | `/api/auth/login` | `browser`, `peer`, `internal` | `console_login` | SDR Manager (this machine): console sign-in and password change. |
| POST | `/api/auth/logout` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/auth/password` | `browser`, `peer`, `internal` | `console_login` | SDR Manager (this machine): console sign-in and password change. |
| GET | `/api/status` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/events` | `browser`, `peer`, `internal` | `streams` | SDR Manager (this machine): its event stream. |
| GET | `/api/devices` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| PATCH | `/api/devices/{device_id}` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/devices/{device_id}` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/devices/{device_id}/serial` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/devices/{device_id}/reservation` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| POST | `/api/devices/{device_id}/reservation` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/devices/{device_id}/reservation` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/v1/sdrs` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/sdrs` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/hotspot` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/hotspot/interfaces` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/hotspot/clients` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| PUT | `/api/hotspot` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/hotspot/enable` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/hotspot/disable` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/hotspot/clients/{mac_address}` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| POST | `/api/hotspot/confirm` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| DELETE | `/api/hotspot` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| PUT | `/api/hotspot/control` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/config` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| GET | `/api/config/download` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| POST | `/api/config` | `browser`, `peer`, `internal` | `data_file_upload` | SDR Manager (this machine): importing a config. |
| GET | `/api/private-access` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |
| PUT | `/api/private-access` | `browser`, `peer`, `internal` | `json_write` | SDR Manager (this machine): signing out, managing devices, reservations and the hotspot. |
| GET | `/api/tls/certificate-authority` | `browser`, `peer`, `internal` | `default` | SDR Manager (this machine): state, status, devices, SDRs, hotspot, config export, its certificate authority. |

## Sentinel, every component in one process (`sentinel_app`)

Profile `sentinel`.

| Method | Path | Who may call | Group | What it is |
| --- | --- | --- | --- | --- |
| GET | `/internal/security/status` | `service` | `internal` | Guard status: GET it with a service credential (or use the CLI). |
| GET | `/api/openapi.json` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/docs` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/docs/oauth2-redirect` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/redoc` | `operator` | `default` | API reference pages and schema: the operator's machine only. |
| GET | `/api/air/adsb/point/{lat}/{lon}/{radius}` | `browser` | `default` | Air: aircraft (polled every 10 s), tracked aircraft. |
| GET | `/api/air/tracking` | `browser` | `default` | Air: aircraft (polled every 10 s), tracked aircraft. |
| POST | `/api/air/tracking` | `browser` | `json_write` | Air: tracked aircraft. |
| DELETE | `/api/air/tracking/{hex}` | `browser` | `json_write` | Air: tracked aircraft. |
| GET | `/api/air/messages` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| GET | `/api/air/messages/stream` | `browser` | `streams` | Notifications: the SSE stream, opened once per tab. |
| POST | `/api/air/messages` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| DELETE | `/api/air/messages/{msg_id}` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| DELETE | `/api/air/messages` | `browser` | `body_free_action` | Notifications: list, raise from the SPA, dismiss. |
| GET | `/api/space/iss` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| GET | `/api/space/satellite/{norad_id}` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| GET | `/api/space/iss/passes` | `browser` | `pass_prediction` | Space: satellite pass prediction. |
| GET | `/api/space/satellite/{norad_id}/passes` | `browser` | `pass_prediction` | Space: satellite pass prediction. |
| GET | `/api/space/passes` | `browser` | `pass_prediction` | Space: satellite pass prediction. |
| GET | `/api/space/daynight` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| GET | `/api/space/tle/status` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| GET | `/api/space/tle/list` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| GET | `/api/space/tle/uncategorised` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| POST | `/api/space/tle/fetch` | `browser` | `tle_input` | Space: pasted TLE text and TLE fetches from a source URL. |
| POST | `/api/space/tle/manual` | `browser` | `tle_input` | Space: pasted TLE text and TLE fetches from a source URL. |
| PATCH | `/api/space/tle/category` | `browser` | `json_write` | Space: recategorising and clearing TLEs. |
| PATCH | `/api/space/tle/satellite` | `browser` | `json_write` | Space: recategorising and clearing TLEs. |
| GET | `/api/space/radio/file` | `browser` | `default` | Space: positions, day/night, TLE lists, the radio file. |
| POST | `/api/space/radio/file` | `browser` | `data_file_upload` | Space: the satellite-radio data file. |
| DELETE | `/api/space/tle` | `browser` | `json_write` | Space: recategorising and clearing TLEs. |
| GET | `/api/comms/aprs/stations` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| GET | `/api/comms/repeaters` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| POST | `/api/comms/repeaters/refresh` | `browser` | `expensive_jobs` | Comms: downloading the repeater list once (UPDATE NOW). |
| GET | `/api/comms/repeaters/file` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| POST | `/api/comms/repeaters/file` | `browser` | `data_file_upload` | Comms: the repeater data file. |
| GET | `/api/comms/mesh/status` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| PUT | `/api/comms/mesh/brokers/{broker_id}/password` | `browser` | `settings_write` | Comms: saving a MeshCore broker's password (write-only). |
| POST | `/api/comms/mesh/companion/scan` | `browser` | `expensive_jobs` | Comms: looking for MeshCore companion radios over Bluetooth, for a few seconds. |
| PUT | `/api/comms/mesh/companion/pin` | `browser` | `settings_write` | Comms: saving the MeshCore companion radio's Bluetooth PIN (write-only). |
| GET | `/api/comms/mesh/nodes` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| GET | `/api/comms/mesh/links` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| GET | `/api/comms/mesh/packets` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| GET | `/api/comms/mesh/packets/{packet_hash}` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| GET | `/api/comms/mesh/messages` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| GET | `/api/comms/mesh/sending` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| PUT | `/api/comms/mesh/sending/login` | `browser` | `mesh_transmit` | Comms: setting, changing or removing the MeshCore sending login (needs the current password). |
| POST | `/api/comms/mesh/sending/sign-in` | `browser` | `mesh_transmit` | Comms: signing in with the MeshCore sending login, so that this browser can send. |
| POST | `/api/comms/mesh/sending/scopes` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| DELETE | `/api/comms/mesh/sending/scopes/{name}` | `browser` | `default` | Comms: removing a MeshCore scope, a radio that isn't connected, or one of the radio's contacts with its messages (only from a browser signed in to send). |
| PUT | `/api/comms/mesh/sending/channel-scope` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| PUT | `/api/comms/mesh/sending/default-scope` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| POST | `/api/comms/mesh/sending/contacts` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| PUT | `/api/comms/mesh/sending/contacts` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| GET | `/api/comms/mesh/sending/contacts/{public_key}` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| DELETE | `/api/comms/mesh/sending/contacts/{peer_key}` | `browser` | `default` | Comms: removing a MeshCore scope, a radio that isn't connected, or one of the radio's contacts with its messages (only from a browser signed in to send). |
| POST | `/api/comms/mesh/sending/announcement` | `browser` | `mesh_transmit` | Comms: having the MeshCore companion radio announce itself, once (only from a browser signed in to send). |
| GET | `/api/comms/mesh/sending/radios` | `browser` | `default` | Comms: APRS stations (polled every 5 s), repeaters, the MeshCore map and log. |
| DELETE | `/api/comms/mesh/sending/radios/{public_key}` | `browser` | `default` | Comms: removing a MeshCore scope, a radio that isn't connected, or one of the radio's contacts with its messages (only from a browser signed in to send). |
| PUT | `/api/comms/mesh/sending/name` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| PUT | `/api/comms/mesh/sending/location` | `browser` | `mesh_transmit` | Comms: choosing the scope of a MeshCore channel, adding a scope to the list or a contact to the radio, naming a contact, and setting the radio's name, default scope and location (only from a browser signed in to send). |
| POST | `/api/comms/mesh/messages` | `browser` | `mesh_transmit` | Comms: sending a message through the MeshCore companion radio (only from a browser signed in to send). |
| GET | `/api/comms/mesh/live/stream` | `browser` | `streams` | Comms: the MeshCore live map's event stream, opened once per open map. |
| GET | `/api/sea/vessels` | `browser` | `default` | Sea: vessels (polled every 10 s), tracks, feed status. |
| GET | `/api/sea/vessels/{mmsi}/track` | `browser` | `default` | Sea: vessels (polled every 10 s), tracks, feed status. |
| GET | `/api/sea/status` | `browser` | `default` | Sea: vessels (polled every 10 s), tracks, feed status. |
| GET | `/api/settings` | `browser`, `internal` | `default` | Settings: the SPA, and every section through the settings client (no credential). |
| GET | `/api/settings/config/preview` | `browser` | `default` | Config file preview and the live file's status (which visible tabs poll every 5 s). |
| POST | `/api/settings/config/upload` | `browser` | `config_upload` | Config file upload (Settings › Upload). |
| GET | `/api/settings/config/file-status` | `browser` | `default` | Config file preview and the live file's status (which visible tabs poll every 5 s). |
| GET | `/api/settings/{namespace}` | `browser`, `internal` | `default` | Settings: the SPA, and every section through the settings client (no credential). |
| PUT | `/api/settings/{namespace}/{key}` | `browser`, `internal` | `settings_write` | Writing a setting: the SPA, and sections through the settings client. |
| DELETE | `/api/settings/{namespace}/{key}` | `browser`, `internal` | `body_free_action` | Resetting a setting to its default (no body). |
| GET | `/api/sdr/radios` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| POST | `/api/sdr/radios` | `browser` | `json_write` | Radio hub: adding, editing and removing radios. |
| PUT | `/api/sdr/radios/{radio_id}` | `browser` | `json_write` | Radio hub: adding, editing and removing radios. |
| DELETE | `/api/sdr/radios/{radio_id}` | `browser` | `json_write` | Radio hub: adding, editing and removing radios. |
| GET | `/api/sdr/groups` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/groups` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| PUT | `/api/sdr/groups/{group_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| DELETE | `/api/sdr/groups/{group_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| GET | `/api/sdr/frequencies` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/frequencies` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| PUT | `/api/sdr/frequencies/{freq_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| PATCH | `/api/sdr/frequencies/{freq_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| DELETE | `/api/sdr/frequencies/{freq_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| GET | `/api/sdr/search-ranges` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/search-ranges` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| PUT | `/api/sdr/search-ranges/{range_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| DELETE | `/api/sdr/search-ranges/{range_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| GET | `/api/sdr/data/frequencies` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/data/frequencies` | `browser` | `data_file_upload` | SDR: the frequency and band-plan data files. |
| GET | `/api/sdr/data/bandplan` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/data/bandplan` | `browser` | `data_file_upload` | SDR: the frequency and band-plan data files. |
| GET | `/api/sdr/recordings` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/recordings/start` | `browser` | `radio_control` | SDR: starting a recording. |
| POST | `/api/sdr/recordings/stop` | `browser` | `recording_upload` | SDR: stopping a recording, which uploads its WAV. |
| PATCH | `/api/sdr/recordings/{rec_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| DELETE | `/api/sdr/recordings/{rec_id}` | `browser` | `json_write` | SDR: editing groups, frequencies, search ranges and recordings. |
| GET | `/api/sdr/recordings/{rec_id}/file` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| GET | `/api/sdr/recordings/{rec_id}/iq` | `browser` | `default` | SDR: groups, frequencies, search ranges, band plan, recordings, where they are saved, and their files. |
| POST | `/api/sdr/connect` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| POST | `/api/sdr/disconnect` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| GET | `/api/sdr/status/{radio_id}` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| WEBSOCKET | `/ws/sdr/{radio_id}/iq` | `browser` | `default` | Radio hub: spectrum, IQ, control and decoded-audio sockets. |
| WEBSOCKET | `/ws/sdr/{radio_id}` | `browser` | `default` | Radio hub: spectrum, IQ, control and decoded-audio sockets. |
| POST | `/api/sdr/decode/ingest` | `decoder` | `decoder_ingest` | Radio hub: decoded events from decoders. |
| GET | `/api/sdr/decode/config` | `decoder` | `decoder_control` | Radio hub: decoders polling their config and registering their manifest. |
| POST | `/api/sdr/aprs/start` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| POST | `/api/sdr/aprs/stop` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| GET | `/api/sdr/aprs/status/{radio_id}` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| POST | `/api/sdr/aprs/ingest` | `decoder` | `decoder_ingest` | Radio hub: decoded events from decoders. |
| GET | `/api/sdr/aprs/config` | `decoder` | `decoder_control` | Radio hub: decoders polling their config and registering their manifest. |
| POST | `/api/sdr/ais/start` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| POST | `/api/sdr/ais/stop` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| GET | `/api/sdr/ais/status/{radio_id}` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| POST | `/api/sdr/ais/ingest` | `decoder` | `decoder_ingest` | Radio hub: decoded events from decoders. |
| GET | `/api/sdr/ais/config` | `decoder` | `decoder_control` | Radio hub: decoders polling their config and registering their manifest. |
| GET | `/api/sdr/decode/status/{radio_id}` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| WEBSOCKET | `/ws/sdr/{radio_id}/decode` | `browser` | `default` | Radio hub: spectrum, IQ, control and decoded-audio sockets. |
| WEBSOCKET | `/ws/sdr/{radio_id}/decode/audio` | `browser` | `default` | Radio hub: spectrum, IQ, control and decoded-audio sockets. |
| GET | `/api/sdr/decoders` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| POST | `/api/sdr/decoders/register` | `decoder` | `decoder_control` | Radio hub: decoders polling their config and registering their manifest. |
| POST | `/api/sdr/decoders/{kind}/start` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| POST | `/api/sdr/decoders/{kind}/stop` | `browser` | `radio_control` | Radio hub: starting and stopping decoders, connecting radios. |
| GET | `/api/sdr/decoders/{kind}/status/{radio_id}` | `browser` | `default` | Radio hub: radios, their status (polled every 3 s), decoder kinds and status. |
| POST | `/api/sdr/decoders/{kind}/ingest` | `decoder` | `decoder_ingest` | Radio hub: decoded events from decoders. |
| GET | `/api/sdr/decoders/{kind}/config` | `decoder` | `decoder_control` | Radio hub: decoders polling their config and registering their manifest. |
| GET | `/internal/radio-hub/iq-captures/{capture_id}` | `service` | `internal` | Staged IQ captures, collected by the SDR section from the hub. |
| DELETE | `/internal/radio-hub/iq-captures/{capture_id}` | `service` | `internal` | Staged IQ captures, collected by the SDR section from the hub. |
| GET | `/api/sdr/adsb/source` | `browser` | `default` | Air: the configured ADS-B source. |
| PUT | `/api/sdr/adsb/source` | `browser` | `json_write` | Air: choosing the ADS-B source and leasing it. |
| DELETE | `/api/sdr/adsb/source` | `browser` | `json_write` | Air: choosing the ADS-B source and leasing it. |
| POST | `/api/sdr/adsb/claim` | `browser` | `json_write` | Air: choosing the ADS-B source and leasing it. |
| DELETE | `/api/sdr/adsb/claim` | `browser` | `json_write` | Air: choosing the ADS-B source and leasing it. |
| GET | `/api/sdr/adsb/config` | `internal` | `decoder_control` | Air: the ADS-B decoder polls its config on the main app's loopback listener, without a credential. |
| GET | `/api/offline-map/basemap/{zoom}/{tile_x}/{tile_y}` | `browser` | `map_tiles` | Offline map tiles, and the live preview tiles the Offline Maps area map shows (MapLibre fetches them from the page). |
| GET | `/api/offline-map/preview/{zoom}/{tile_x}/{tile_y}` | `browser` | `map_tiles` | Offline map tiles, and the live preview tiles the Offline Maps area map shows (MapLibre fetches them from the page). |
| GET | `/api/offline-map/status` | `browser` | `default` | Offline map status and regions (polled every 1.5 s during a download). |
| POST | `/api/offline-map/estimate` | `browser` | `expensive_jobs` | Offline map downloads: estimating, starting and deleting a region. |
| POST | `/api/offline-map/regions` | `browser` | `expensive_jobs` | Offline map downloads: estimating, starting and deleting a region. |
| GET | `/api/offline-map/regions` | `browser` | `default` | Offline map status and regions (polled every 1.5 s during a download). |
| GET | `/api/offline-map/regions/{region_id}` | `browser` | `default` | Offline map status and regions (polled every 1.5 s during a download). |
| DELETE | `/api/offline-map/regions/{region_id}` | `browser` | `expensive_jobs` | Offline map downloads: estimating, starting and deleting a region. |
| GET | `/api/app/sections` | `browser` | `default` | The shell's boot data: sections, docs deployment, app mode. |
| GET | `/api/app/docs` | `browser` | `default` | The shell's boot data: sections, docs deployment, app mode. |
| GET | `/api/app/mode` | `browser` | `default` | The shell's boot data: sections, docs deployment, app mode. |
| GET | `/api/app/certificate-authority` | `browser` | `default` | This deployment's certificate authority (public by nature), so each device can trust the page over HTTPS. Opened from the Settings card or typed into a phone's browser. |
| GET | `/api/app/certificate-authority.crt` | `browser` | `default` | This deployment's certificate authority (public by nature), so each device can trust the page over HTTPS. Opened from the Settings card or typed into a phone's browser. |
| POST | `/internal/registry/register` | `service` | `internal` | Service registration and discovery (every service; sdr-manager-remote discovers sdr-manager-local). |
| GET | `/internal/registry/services` | `service` | `internal` | Service registration and discovery (every service; sdr-manager-remote discovers sdr-manager-local). |
| GET | `/api/documentation/guides` | `browser` | `default` | Docs: the getting-started guides. |
| GET | `/api/sdr-manager/remote/hosts` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| POST | `/api/sdr-manager/remote/hosts` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| GET | `/api/sdr-manager/remote/hosts/locations` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| POST | `/api/sdr-manager/remote/hosts/certificate` | `browser` | `expensive_jobs` | SDR Manager (other machines): reading and trusting a host's certificate authority, which reaches out over the LAN. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| PUT | `/api/sdr-manager/remote/hosts/{host_id}` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| POST | `/api/sdr-manager/remote/hosts/{host_id}/certificate` | `browser` | `expensive_jobs` | SDR Manager (other machines): reading and trusting a host's certificate authority, which reaches out over the LAN. |
| PUT | `/api/sdr-manager/remote/hosts/{host_id}/certificate` | `browser` | `expensive_jobs` | SDR Manager (other machines): reading and trusting a host's certificate authority, which reaches out over the LAN. |
| DELETE | `/api/sdr-manager/remote/hosts/{host_id}` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| POST | `/api/sdr-manager/remote/hosts/{host_id}/test` | `browser` | `expensive_jobs` | SDR Manager (other machines): host connection tests reach out over the LAN. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}/info` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}/devices` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}/devices/records` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| PATCH | `/api/sdr-manager/remote/hosts/{host_id}/devices/{device_id}` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| DELETE | `/api/sdr-manager/remote/hosts/{host_id}/devices/{device_id}` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| POST | `/api/sdr-manager/remote/hosts/{host_id}/devices/{device_id}/serial` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}/wifi` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| PUT | `/api/sdr-manager/remote/hosts/{host_id}/wifi` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| DELETE | `/api/sdr-manager/remote/hosts/{host_id}/wifi` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| POST | `/api/sdr-manager/remote/hosts/{host_id}/wifi/enable` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| POST | `/api/sdr-manager/remote/hosts/{host_id}/wifi/disable` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| POST | `/api/sdr-manager/remote/hosts/{host_id}/wifi/confirm` | `browser` | `json_write` | SDR Manager (other machines): adding hosts, managing their devices and Wi-Fi. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}/wifi/interfaces` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| GET | `/api/sdr-manager/remote/hosts/{host_id}/wifi/clients` | `browser` | `default` | SDR Manager (other machines): hosts, their devices, Wi-Fi state and locations. |
| GET | `/health` | `internal`, `operator` | `health` | Health probes: this machine (loopback), core's registry probes (internal), the operator. |
| GET | `/favicon.ico` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/assets/**` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/fonts/**` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/spa-assets/**` | `page` | `spa_shell` | Map assets, fonts, the hashed Vue bundle, the favicon. |
| GET | `/remotes/**` | `page` | `spa_shell` | Section UI remotes (Module Federation), served by each section; core answers 404. |
| GET | `/{full_path:path}` | `page` | `spa_shell` | The SPA shell for every client-side route (vue-router). Last: it matches every GET. |
