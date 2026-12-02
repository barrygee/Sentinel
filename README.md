<a href="https://barrygee.github.io/sentinel-site/"><img src="docs/assets/readme/hero.jpg" alt="Sentinel: satellite passes from stored orbital TLE data, the ISS and thousands more, fully offline" width="100%" /></a>

<p align="center">
  <em>Sentinel: a lookout, a guard, a sentry, posted to keep watch, detect approaching threats, and raise the alarm.</em>
</p>

<p align="center">
  <strong>A real-time, off-grid first platform with air, space, sea, land and RF capabilities.</strong>
</p>

<p align="center">
  <a href="docs/getting-started/full-sentinel.md"><strong>Getting started</strong></a> ·
  <a href="docs/getting-started/sdr-manager-only.md">SDR Manager only</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="#licence">Licence</a> ·
  <a href="https://barrygee.github.io/sentinel-site/">Website</a>
</p>

<a name="explore"></a>
<p><img src="docs/assets/readme/head-explore.png" alt="Explore" width="100%" />
<img src="docs/assets/readme/list-sections.png" alt="Maps: Air, aircraft from ADS-B; Space, satellites and passes on a flat map or a 3D globe; Sea, ships from AIS; Land, APRS stations and the UK repeater directory. Radio: SDR, spectrum, waterfall, audio and recording; SDR Manager, sets up and shares the dongles on every computer." width="100%" /></p>

Sentinel has five sections. Air, Space, Sea and Land each have their own interactive map, and SDR runs your RTL-SDR radios. **SDR Manager** sets up the dongles plugged into this computer and others, and shares them with other Sentinels.

<a name="off-grid"></a>
<p><img src="docs/assets/readme/head-off-grid.png" alt="Off-grid" width="100%" />
<img src="docs/assets/readme/list-off-grid-sources.png" alt="Off-grid: Air, your local SDR and Sentinel ADS-B decoder; Space, stored TLEs; Sea, your local SDR and Sentinel AIS decoder; Land, your local SDR and Sentinel APRS decoder; SDR, your radios; Maps, downloaded map tiles. Online: Air, your chosen ADS-B provider or selected remote SDR; Space, stored TLEs; Sea, your chosen AIS provider or selected remote SDR; Land, built-in data source or your selected remote SDR; SDR, your radios; Maps, online map tiles." width="100%" /></p>

Every section has an online and an off-grid data source (switch with **Online / Off Grid** in Settings), and maps you download keep working without internet.

<a name="getting-started"></a>
<p><img src="docs/assets/readme/head-set-up.png" alt="Set up" width="100%" /></p>
<p>
<a href="docs/getting-started/full-sentinel.md#1-install-docker-and-git"><img src="docs/assets/readme/row-set-up-01.png" alt="01 Install Docker and Git" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#2-download-sentinel"><img src="docs/assets/readme/row-set-up-02.png" alt="02 Download Sentinel" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#3-start-sentinel"><img src="docs/assets/readme/row-set-up-03.png" alt="03 Start Sentinel" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#4-open-sentinel"><img src="docs/assets/readme/row-set-up-04.png" alt="04 Open Sentinel" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#5-name-this-computer-and-set-its-location"><img src="docs/assets/readme/row-set-up-05.png" alt="05 Name and location" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#6-load-the-satellites"><img src="docs/assets/readme/row-set-up-06.png" alt="06 Load the satellites" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#7-see-ships"><img src="docs/assets/readme/row-set-up-07.png" alt="07 See ships" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#8-add-a-radio-optional"><img src="docs/assets/readme/row-set-up-08.png" alt="08 Add a radio" width="100%" /></a>
<a href="docs/getting-started/full-sentinel.md#9-switch-on-land-optional"><img src="docs/assets/readme/row-set-up-09.png" alt="09 Switch on Land" width="100%" /></a>
<a href="docs/getting-started/sdr-manager-only.md"><img src="docs/assets/readme/row-set-up-10.png" alt="10 SDR Manager only" width="100%" /></a>
</p>

New to Sentinel? Follow the step-by-step guide above. It is also inside the app at `/getting-started/`.

### Quick start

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

<a name="sdr-manager-your-dongles"></a>
<p><img src="docs/assets/readme/head-sdr.png" alt="SDR" width="100%" /></p>

### SDR Manager: your dongles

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

### SDR recordings

The **Record** button (●) in the SDR radio panel saves a WAV of what you're listening to and, with **Settings › SDR › Record Raw IQ with Recordings** on, a raw IQ file of the whole band. Play, download and delete them from the panel's **RECORDINGS** tab.

They're kept inside Docker, in the `sdr_recordings` volume. To save them to a folder on this computer instead, set it in `.env` and restart the SDR service:

```bash
SENTINEL_RECORDINGS_DIRECTORY=~/SentinelRecordings
docker compose up -d sdr
```

This only affects new recordings. Each recording remembers the folder it was saved in, so nothing already saved is moved.

<a name="for-developers"></a>
<p><img src="docs/assets/readme/head-develop.png" alt="Develop" width="100%" /></p>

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

<a name="documentation"></a>
<p><img src="docs/assets/readme/head-docs.png" alt="Docs" width="100%" /></p>
<p>
<a href="docs/getting-started/full-sentinel.md"><img src="docs/assets/readme/row-docs-01.png" alt="01 Getting started" width="100%" /></a>
<a href="docs/getting-started/sdr-manager-only.md"><img src="docs/assets/readme/row-docs-02.png" alt="02 Radio host" width="100%" /></a>
<a href="docs/configuration.md"><img src="docs/assets/readme/row-docs-03.png" alt="03 Environment variables" width="100%" /></a>
<a href="docs/operations.md"><img src="docs/assets/readme/row-docs-04.png" alt="04 Run and maintain" width="100%" /></a>
<a href="docs/upgrading.md"><img src="docs/assets/readme/row-docs-05.png" alt="05 Upgrade" width="100%" /></a>
<a href="docs/radio-host.md"><img src="docs/assets/readme/row-docs-06.png" alt="06 Second machine" width="100%" /></a>
<a href="docs/architecture/overview.md"><img src="docs/assets/readme/row-docs-07.png" alt="07 How it works" width="100%" /></a>
<a href="docs/development/setup.md"><img src="docs/assets/readme/row-docs-08.png" alt="08 Development" width="100%" /></a>
<a href="CONTRIBUTING.md"><img src="docs/assets/readme/row-docs-09.png" alt="09 Contributing" width="100%" /></a>
<a href="docs/adr/"><img src="docs/assets/readme/row-docs-10.png" alt="10 Design decisions" width="100%" /></a>
</p>

<a name="licence"></a>
<p><img src="docs/assets/readme/head-licence.png" alt="Licence" width="100%" /></p>

Sentinel is open source under the [Apache License 2.0](LICENSE). Copyright 2026 Barry Gee ([barrygee](https://github.com/barrygee)) and the Sentinel contributors. If you share Sentinel or a work based on it, keep the [`NOTICE`](NOTICE) file with it.

The [`decoder/aprs/`](decoder/aprs/) directory is the one exception: it uses the GPL library aprslib, so it is licensed under the [GNU GPL v3.0 or later](decoder/aprs/LICENSE).

### Third-party software

Sentinel includes and runs software and data made by others, such as readsb, Dire Wolf, librtlsdr, dsd-fme, MapLibre, Vue and the online data feeds. **These are not part of Sentinel** and were not written by its author. Each stays under its own licence, which Sentinel's licence does not cover, and their inclusion does not mean their authors endorse Sentinel. The maps show a short credit for their data in the bottom-right corner. The full list, with licences and the full map credits, is in [`NOTICE`](NOTICE).

### Disclaimer

Sentinel is provided "as is", without warranty of any kind. **You download, install and use it entirely at your own risk.** The author and contributors are not liable for any damage, data loss, equipment fault, legal consequence or other harm arising from its use (Apache License 2.0, sections 7 and 8).

Positions and data shown may be delayed, inaccurate or incomplete. **Do not use Sentinel for navigation, air traffic, collision avoidance or any safety-of-life purpose.**

You are solely responsible for making sure your use of radio receivers and decoders follows the laws where you are. In the UK this includes the Wireless Telegraphy Act 2006, which restricts listening to, and passing on, messages you are not authorised to receive.

<a href="https://github.com/barrygee/Sentinel"><img src="docs/assets/readme/footer.png" alt="Sentinel, © 2026 Barry Gee, github.com/barrygee/Sentinel" width="100%" /></a>

<p align="center">
  <a href="https://barrygee.github.io/sentinel-site/">Website</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="NOTICE">Open-source credits</a>
</p>
