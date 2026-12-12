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

Sentinel installs on **Linux** (Debian, Ubuntu, Raspberry Pi OS 64-bit, on x86_64 or arm64) and on a **Mac with Apple Silicon** and [Homebrew](https://brew.sh). Run these as yourself, not with sudo; `install.sh` asks for your password when a step needs it:

```bash
sudo mkdir -p /opt/sentinel && sudo chown "$USER" /opt/sentinel
git clone https://github.com/barrygee/Sentinel.git /opt/sentinel
cd /opt/sentinel
./install.sh
```

Open **http://localhost:8080**. The first install builds the radio decoders, which takes a while (longer on a Pi). Sentinel then starts by itself at every boot (Linux) or login (Mac). Follow [Getting started](docs/getting-started/full-sentinel.md) for the first settings, and [Installing Sentinel](docs/native-install.md) for every option.

A fresh install has no offline map tiles. The online map works straight away, but terrain contours and the offline basemap need tiles first: download an area in **Settings › Offline Maps** (press **WHOLE WORLD** there to cover the whole world, to city level by default). One download works in every theme, and the Space globe needs no download. Until you do, the map's Terrain button is greyed out. (Or copy existing `uk.pmtiles` / `uk-terrain.pmtiles` archives into the checkout's `frontend/assets/tiles/`.)

### Everyday use

On Linux, the commands that start or stop the services need `sudo`; on a Mac, none do.

| To                     | Run                                                          |
| ---------------------- | ------------------------------------------------------------ |
| Start, stop, restart   | `sudo sentinel start`, `sudo sentinel stop`, `sudo sentinel restart` |
| See what is running    | `sentinel status`                                            |
| Find out what is wrong | `sentinel doctor`: it checks every part and gives a fix for each problem |
| Read the logs          | `sentinel logs` (`sentinel logs sdr-manager-local` for SDR Manager) |
| Change a setting       | `sudo sentinel config edit`, then `sudo sentinel restart`    |
| Update                 | `sentinel update`                                            |

`sentinel --help` lists every command.

### Running Sentinel in Docker

Docker still works, and is how to run Sentinel on Windows. You need **Docker with Docker Compose**:

```bash
git clone https://github.com/barrygee/Sentinel.git && cd Sentinel
docker compose up --build -d
```

Open **http://localhost:8080**. The first build takes a few minutes. Under Docker, Sentinel runs as several containers (sections, radio hub, gateway, message bus) that Compose starts together. The in-app guide runs in its own container, `docs`; to run without it, add `--scale docs=0`, or set `SENTINEL_DOCS_REPLICAS=0` in `.env` to leave it out for good. The guides are still in [`docs/getting-started/`](docs/getting-started/full-sentinel.md).

Docker support will be removed in a later release. To move a Docker install to the native one, stop it with `docker compose stop` (not `down -v`), run `./install.sh`, then `sentinel import-docker`: [Moving from Docker](docs/native-install.md#moving-from-docker).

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

**Settings › SDR** looks after RTL-SDR dongles: the ones plugged into this computer and the ones on other computers, such as a Raspberry Pi by the antenna, all under **SENTINEL HOSTS**. Managing other computers works out of the box.

**Installed with `./install.sh`**, SDR Manager for this computer's dongles is part of every install: plug a dongle in and it appears under **This machine**. On Linux, `install.sh` also sets up the USB access, stops Linux claiming the dongle as a TV tuner and raises the USB buffer. For a computer that only shares its dongles, with no maps, set `SENTINEL_MODE=sdr-manager-local-only` with `sudo sentinel config edit`, then `sudo sentinel restart`: [SDR Manager only](docs/getting-started/sdr-manager-only.md).

**In Docker**, pick one setup in `.env` (the top of `.env.example` lists them) and start Sentinel as usual:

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

Installed with `./install.sh`, they're kept in the `recordings` folder of Sentinel's data folder: `/var/lib/sentinel/recordings` on Linux, `~/Library/Application Support/Sentinel/recordings` on a Mac.

In Docker, they're kept in the `sdr_recordings` volume. To save them to a folder on this computer instead, set it in `.env` and restart the SDR service:

```bash
SENTINEL_RECORDINGS_DIRECTORY=~/SentinelRecordings
docker compose up -d sdr
```

This only affects new recordings. Each recording remembers the folder it was saved in, so nothing already saved is moved.


| Task                       | Command                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| Dev loop with hot reload   | `uv run --project backend sentinel dev`, then `cd frontend/vue && npm run dev` and open http://localhost:5173 |
| Dev loop in Docker         | Set `COMPOSE_FILE=docker-compose.yml:compose.dev.yaml` in `.env`, then `docker compose up` |
| Deployment build           | `./install.sh` (Docker: `docker compose up --build -d`)                                     |
| Backend tests              | `uv run --project backend pytest`                                                          |
| Frontend tests (100% gate) | `cd frontend/vue && npm run test:coverage`                                                 |
| Browser and a11y tests     | `cd frontend/vue && npm run test:e2e`                                                      |

Sentinel stores its data in SQLite. It creates and updates its tables when it starts, so there is no separate migration step.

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
