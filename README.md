<p align="center">
  <em>Sentinel: a lookout, a guard, a sentry, posted to keep watch, detect approaching threats, and raise the alarm.</em>
</p>

<p align="center">
  <strong>A real-time, off-grid first platform with air, space, sea, land and RF capabilities.</strong>
</p>

<p align="center">
  <a href="docs/getting-started/full-sentinel.md"><strong>Getting started</strong></a> ·
  <a href="docs/getting-started/sdr-manager-only.md">SDR Manager only</a> ·
  <a href="docs/">Documentation</a> ·
  <a href="#licence">Licence</a> ·
  <a href="https://barrygee.github.io/sentinel-site/">Website</a>
</p>

Sentinel has five sections. Air, Space, Sea and Land each have their own interactive map, and SDR runs your RTL-SDR radios. **SDR Manager** sets up the dongles plugged into this computer and others, and shares them with other Sentinels.

Every section has an online and an off-grid data source (switch with **Online / Off Grid** in Settings), and maps you download keep working without internet.


New to Sentinel? Follow the step-by-step guide above. It is also inside the app at `/getting-started/`.

### Quick start

You need **Docker with Docker Compose**. Nothing else is required to run Sentinel.

```bash
git clone https://github.com/barrygee/Sentinel.git && cd Sentinel
docker compose up --build -d
```

Open **http://localhost:8080**. The first build takes a few minutes. Then follow [Getting started](docs/getting-started/full-sentinel.md) for the first settings.

A fresh clone has no offline map tiles. The online map works straight away, but terrain contours and the offline basemap need tiles first: download an area in **Settings › Offline Maps** (press **WHOLE WORLD** there to cover the whole world, to city level by default). One download works in every theme, and the Space globe needs no download. Until you do, the map's Terrain button is greyed out. (Or copy existing `uk.pmtiles` / `uk-terrain.pmtiles` archives into `frontend/assets/tiles/`.)

Docker is the only supported way to run Sentinel: it runs as several services (sections, radio hub, gateway, message bus) that Compose starts together. The one exception is SDR Manager on a Mac, below.

### Without the in-app guide

The in-app guide runs in its own container, `docs`, which starts by default. To run Sentinel without it:

```bash
docker compose up --build -d --scale docs=0
```

To leave it out for good, set `SENTINEL_DOCS_REPLICAS=0` in `.env`. Sentinel works the same, but the in-app guide at `/getting-started/` can't load; the guides are still in [`docs/getting-started/`](docs/getting-started/full-sentinel.md).

### HTTPS: trust the certificate

Sentinel also serves its page over HTTPS on port **8444**, using a certificate from its own certificate authority. Each device has to trust that authority once, or the browser warns "Your connection is not private".

1. Open Sentinel at its plain address (`http://localhost:8080`), then **Settings › App Settings › ACCESS › Secure Connection (HTTPS)** › **DOWNLOAD CERTIFICATE**. This saves `sentinel-certificate-authority.crt`.
2. Install it. On a Mac, **don't double-click the file** (Keychain Access often fails with **Error: -25294**). Open the **Terminal** app (**Cmd+Space**, type `Terminal`, **Return**) and paste these one at a time:

    ```bash
    # Check the file is there and is your Sentinel's: the fingerprint must match the one under Certificate in Settings
    openssl x509 -in ~/Downloads/sentinel-certificate-authority.crt -noout -subject -fingerprint -sha256

    # Install and trust it for your Mac account: macOS asks for your password in a window, then nothing prints
    security add-trusted-cert -r trustRoot -k ~/Library/Keychains/login.keychain-db ~/Downloads/sentinel-certificate-authority.crt

    # Check it worked: prints "...certificate verification successful."
    security verify-cert -c ~/Downloads/sentinel-certificate-authority.crt
    ```

    For every user on the Mac, a renamed download, Firefox, or if a step prints something else, follow [Mac, step by step](docs/https.md#mac-step-by-step).

3. Quit the browser completely with **Cmd+Q**, reopen it, then go to `https://localhost:8444`.

Other devices (iPhone, iPad, Android, Windows, Linux, Firefox) and opening Sentinel from other computers on your network: [HTTPS](docs/https.md).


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

Step by step: [This computer's dongles](docs/getting-started/full-sentinel.md#10-add-a-radio-optional) · [SDR Manager only](docs/getting-started/sdr-manager-only.md). For developers: [services/sdr-manager-local](services/sdr-manager-local/README.md) and [services/sdr-manager-remote](services/sdr-manager-remote/README.md).

### SDR recordings

The **Record** button (●) in the SDR radio panel saves a WAV of what you're listening to and, with **Settings › SDR › Record Raw IQ with Recordings** on, a raw IQ file of the whole band. Play, download and delete them from the panel's **RECORDINGS** tab.

They're kept inside Docker, in the `sdr_recordings` volume. To save them to a folder on this computer instead, set it in `.env` and restart the SDR service:

```bash
SENTINEL_RECORDINGS_DIRECTORY=~/SentinelRecordings
docker compose up -d sdr
```

This only affects new recordings. Each recording remembers the folder it was saved in, so nothing already saved is moved.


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


<a name="licence"></a>

Sentinel is open source under the [Apache License 2.0](LICENSE). Copyright 2026 Barry Gee ([barrygee](https://github.com/barrygee)) and the Sentinel contributors. If you share Sentinel or a work based on it, keep the [`NOTICE`](NOTICE) file with it.

The [`decoder/aprs/`](decoder/aprs/) directory is the one exception: it uses the GPL library aprslib, so it is licensed under the [GNU GPL v3.0 or later](decoder/aprs/LICENSE).

### Third-party software

Sentinel includes and runs software and data made by others, such as readsb, Dire Wolf, librtlsdr, dsd-fme, MapLibre, Vue and the online data feeds. **These are not part of Sentinel** and were not written by its author. Each stays under its own licence, which Sentinel's licence does not cover, and their inclusion does not mean their authors endorse Sentinel. The maps show a short credit for their data in the bottom-right corner. The full list, with licences and the full map credits, is in [`NOTICE`](NOTICE).

### Disclaimer

Sentinel is provided "as is", without warranty of any kind. **You download, install and use it entirely at your own risk.** The author and contributors are not liable for any damage, data loss, equipment fault, legal consequence or other harm arising from its use (Apache License 2.0, sections 7 and 8).

Positions and data shown may be delayed, inaccurate or incomplete. **Do not use Sentinel for navigation, air traffic, collision avoidance or any safety-of-life purpose.**

You are solely responsible for making sure your use of radio receivers and decoders follows the laws where you are. In the UK this includes the Wireless Telegraphy Act 2006, which restricts listening to, and passing on, messages you are not authorised to receive.

<p align="center">
  <a href="https://barrygee.github.io/sentinel-site/">Website</a> ·
  <a href="CHANGELOG.md">Changelog</a> ·
  <a href="CONTRIBUTING.md">Contributing</a> ·
  <a href="NOTICE">Open-source credits</a>
</p>
