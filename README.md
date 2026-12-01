<p align="center">
  <img src="docs/assets/sentinel-banner.svg" alt="Sentinel" width="100%" />
</p>

<p align="center">
  <em>Sentinel: a lookout, a guard, a sentry, posted to keep watch, detect approaching threats, and raise the alarm.</em>
</p>

<p align="center">
  <strong>A real-time, offline-capable surveillance dashboard for air, space, sea, land and radio.</strong>
</p>

<p align="center">
  <a href="docs/getting-started/full-sentinel.md"><strong>Getting started</strong></a> ·
  <a href="docs/getting-started/sdr-manager-only.md">SDR Manager only</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="#licence">Licence</a>
</p>

---

Sentinel has five sections. Air, Space, Sea and Land each have their own interactive map:

- **Air**: aircraft (ADS-B)
- **Space**: satellites (SGP4), passes and the day/night terminator, on a flat map or a 3D globe
- **Sea**: ships (AIS)
- **Land**: APRS stations and the UK repeater directory
- **SDR**: your RTL-SDR radios, with spectrum, waterfall, audio and recording

It also includes **SDR Manager**, which sets up the dongles plugged into this computer and others, and shares them with other Sentinels.

Every section has an online and an off-grid data source (switch with **Online / Off Grid** in Settings), and maps you download keep working without internet.

## Getting started

New to Sentinel? Follow the step-by-step guide. It is also inside the app at `/getting-started/`.

- **[Getting started: Sentinel](docs/getting-started/full-sentinel.md)**: install it, then make the first settings.
- **[Getting started: SDR Manager only](docs/getting-started/sdr-manager-only.md)**: turn a Raspberry Pi or spare computer into a radio host for another Sentinel.

## Quick start

You need **Docker with Docker Compose**. Nothing else is required to run Sentinel.

```bash
git clone https://github.com/barrygee/Sentinel.git && cd Sentinel
docker compose up --build -d
```

Open **http://localhost:8080**. The first build takes a few minutes. Then follow [Getting started](docs/getting-started/full-sentinel.md) for the first settings.

Docker is the only supported way to run Sentinel: it runs as several services (sections, radio hub, gateway, message bus) that Compose starts together. The one exception is SDR Manager on a Mac, below.

### Without the in-app guide

The in-app guide runs in its own container, `docs`, which starts by default. To run Sentinel without it:

```bash
docker compose up --build -d --scale docs=0
```

To leave it out for good, set `SENTINEL_DOCS_REPLICAS=0` in `.env`. Sentinel works the same, but the in-app guide at `/getting-started/` can't load; the guides are still in [`docs/getting-started/`](docs/getting-started/full-sentinel.md).

## SDR Manager: your dongles

**Settings › SDR** looks after RTL-SDR dongles: the ones plugged into this computer and the ones on other computers, such as a Raspberry Pi by the antenna, all under **SENTINEL HOSTS**. Managing other computers works out of the box. For this computer's own dongles, pick one setup in `.env` (the top of `.env.example` lists them) and start Sentinel as usual:

| Setup                                     | `.env`                                                                                      |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| Linux: Sentinel + this computer's dongles | `COMPOSE_PROFILES=sdr-manager-local`                                                        |
| Linux or Pi: SDR Manager only (no map)    | `COMPOSE_FILE=compose.sdr-manager-local-only.yaml` and `COMPOSE_PROFILES=sdr-manager-local` |
| Mac: Sentinel + this Mac's dongles        | `SDR_MANAGER_LOCAL_NATIVE=1`                                                                |
| Mac: SDR Manager only (no map)            | `COMPOSE_FILE=compose.sdr-manager-local-only.yaml` and `SDR_MANAGER_LOCAL_NATIVE=1`         |

On a Mac, Docker Desktop can't reach USB, so SDR Manager runs as a Mac program beside Docker (`brew install librtlsdr uv` first):

```bash
uv run --project backend sdr-manager-local install    # start now and at every login
uv run --project backend sdr-manager-local status     # check it, with a fix for each problem
```

Turning on this computer's dongles adds them beside other computers'; it replaces nothing. **Settings › SDR › SENTINEL HOSTS** lists **This machine** first, then each computer you added with **+ ADD A NEW SENTINEL HOST**. Radios from every computer appear together in the SDR panel, and each decoder (ADS-B, APRS, AIS, voice) can use a dongle on any of them. Each dongle does one job at a time.

Step by step: [This computer's dongles](docs/getting-started/full-sentinel.md#8-add-a-radio-optional) · [SDR Manager only](docs/getting-started/sdr-manager-only.md). For developers: [services/sdr-manager-local](services/sdr-manager-local/README.md) and [services/sdr-manager-remote](services/sdr-manager-remote/README.md).

## SDR recordings

The **Record** button (●) in the SDR radio panel saves a WAV of what you're listening to and, with **Settings › SDR › Record Raw IQ with Recordings** on, a raw IQ file of the whole band. Play, download and delete them from the panel's **RECORDINGS** tab.

They're kept inside Docker, in the `sdr_recordings` volume. To save them to a folder on this computer instead, set it in `.env` and restart the SDR service:

```bash
SENTINEL_RECORDINGS_DIRECTORY=~/SentinelRecordings
docker compose up -d sdr
```

This only affects new recordings. Each recording remembers the folder it was saved in, so nothing already saved is moved.

## For developers

| Task                       | Command                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| Dev loop with hot reload   | Set `COMPOSE_FILE=docker-compose.yml:compose.dev.yaml` in `.env`, then `docker compose up` |
| Frontend dev server (HMR)  | `cd frontend/vue && npm run dev`, then open http://localhost:5173                          |
| Deployment build           | `docker compose up --build -d`                                                             |
| Backend tests              | `uv run --project backend pytest`                                                          |
| Frontend tests (100% gate) | `cd frontend/vue && npm run test:coverage`                                                 |
| Browser and a11y tests     | `cd frontend/vue && npm run test:e2e`                                                      |

Sentinel stores its data in SQLite. Each service creates and updates its own tables when it starts, so there is no separate migration step.

Full details: [Set up for development](docs/development/setup.md) · [Testing](docs/development/testing.md) · [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

| To                                           | Read                                                                                                                   |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Install Sentinel and make the first settings | [Getting started: Sentinel](docs/getting-started/full-sentinel.md)                                                     |
| Set up a radio host                          | [Getting started: SDR Manager only](docs/getting-started/sdr-manager-only.md)                                          |
| Configure, run and look after it             | [Environment variables](docs/configuration.md) · [Run and maintain](docs/operations.md) · [Upgrade](docs/upgrading.md) |
| Run the radios on a second machine           | [docs/radio-host.md](docs/radio-host.md)                                                                               |
| Understand how it works                      | [How it works](docs/architecture/overview.md)                                                                          |
| Work on the code                             | [Set up for development](docs/development/setup.md) · [CONTRIBUTING.md](CONTRIBUTING.md)                               |
| See the design decisions                     | [docs/adr/](docs/adr/)                                                                                                 |

## Licence

Sentinel is open source under the [Apache License 2.0](LICENSE). Copyright 2026 Barry Gee ([barrygee](https://github.com/barrygee)) and the Sentinel contributors. If you share Sentinel or a work based on it, keep the [`NOTICE`](NOTICE) file with it.

The [`decoder/aprs/`](decoder/aprs/) directory is the one exception: it uses the GPL library aprslib, so it is licensed under the [GNU GPL v3.0 or later](decoder/aprs/LICENSE).

## Third-party software

Sentinel includes and runs software and data made by others, such as readsb, Dire Wolf, librtlsdr, dsd-fme, MapLibre, Vue and the online data feeds. **These are not part of Sentinel** and were not written by its author. Each stays under its own licence, which Sentinel's licence does not cover, and their inclusion does not mean their authors endorse Sentinel. The maps show a short credit for their data in the bottom-right corner. The full list, with licences and the full map credits, is in [`NOTICE`](NOTICE).

## Disclaimer

Sentinel is provided "as is", without warranty of any kind. **You download, install and use it entirely at your own risk.** The author and contributors are not liable for any damage, data loss, equipment fault, legal consequence or other harm arising from its use (Apache License 2.0, sections 7 and 8).

Positions and data shown may be delayed, inaccurate or incomplete. **Do not use Sentinel for navigation, air traffic, collision avoidance or any safety-of-life purpose.**

You are solely responsible for making sure your use of radio receivers and decoders follows the laws where you are. In the UK this includes the Wireless Telegraphy Act 2006, which restricts listening to, and passing on, messages you are not authorised to receive.
