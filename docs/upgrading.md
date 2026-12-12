# Upgrade

## Installed with `./install.sh`

```bash
sentinel update                   # as yourself, without sudo
sentinel status                   # every process running
```

`sentinel update` runs `git pull --ff-only` in the checkout. If that brought anything new, it runs `./install.sh --reuse-options`, which rebuilds only what moved, rewrites the services and restarts everything on the new code; otherwise it does nothing. Then hard-reload the browser (Ctrl+Shift+R, Cmd+Shift+R on macOS). Data is kept; the database updates itself.

- **What changed:** the [changelog](https://github.com/barrygee/Sentinel/blob/main/CHANGELOG.md), or `CHANGELOG.md` in your copy.
- **Want a way back?** [Back up](operations.md#back-up-or-restore-the-data-folder) first.
- **Go back:** `git checkout <commit>`, then `./install.sh --reuse-options`. Return with `git checkout main`, then `sentinel update`.

## In Docker

```bash
git pull
docker compose up --build -d      # add --profile … if you run decoders without COMPOSE_PROFILES
docker compose ps                 # everything (healthy)
```

Then hard-reload the browser. Data is kept; databases update themselves.

- **Want a way back?** [Back up](operations.md#back-up-or-restore-a-volume) first.
- **Go back:** `git checkout <commit>` then `docker compose up --build -d`. Return with `git checkout main && git pull`.

Check the one-off steps below for anything newer than your copy (`git log -1 --format=%cd`).

## Moving from Docker to the native install

Sentinel now installs without Docker ([Installing Sentinel](native-install.md)), and Docker support will be removed in a later release. `sentinel import-docker` brings a Docker install's data across. Docker is only read: its volumes and your checkout are left as they were, so you can go back.

1. Stop the stack, keeping its volumes (`stop`, not `down -v`):

    ```bash
    docker compose stop
    ```

2. Install natively, from the same checkout or a new one ([Install](native-install.md#install)):

    ```bash
    ./install.sh
    ```

3. Stop the native install, import, then start it again (on macOS, leave out `sudo`):

    ```bash
    sudo sentinel stop
    sudo sentinel import-docker --force
    sudo sentinel start
    sentinel status
    ```

    `--force` is needed because `install.sh` has already started the app, which made data of its own; every file it replaces is kept beside the new one as `*.before-import-docker`. Run it from another folder than the Docker checkout? Add `--from <that checkout>`. A compose project with another name than its folder? Add `--project <name>`. `sentinel import-docker --help` lists the options.

What comes across:

- every section's database, merged into one `sentinel.db`;
- this computer's SDR Manager database;
- the deployment's certificate authority, so other Sentinels that trust this one keep trusting it, and devices that trust its HTTPS certificate keep trusting it;
- recordings (from the `sdr_recordings` volume or `SENTINEL_RECORDINGS_DIRECTORY`), offline map regions and uncollected IQ captures;
- `config/sentinel_config.json` and data files you changed in `backend/data/`;
- the `.env` settings that still mean something natively, added to `sentinel.env`.

It refuses, writing nothing, while the Docker stack or native Sentinel is running. Once the native install works, you can remove the Docker volumes (`docker compose down -v`) and images.

## One-off steps

### The web page over HTTPS (November 2026)

Sentinel now serves its page over HTTPS on port 8444 too, with a certificate from its own certificate authority. Nothing changes until you use it: plain HTTP on 8080 keeps working. To open it from other devices, set `SENTINEL_WEB_HOSTNAMES` and install the certificate authority on each device ([HTTPS](https.md)).

### SDR Manager serves HTTPS (November 2026)

SDR Manager on each SDR host now serves HTTPS on port 8000, so other Sentinels' console passwords no longer cross the network readable. Upgrade the SDR hosts as usual: in Docker, `docker compose up --build -d` issues the certificate (on a Mac, then run `uv run --project backend sdr-manager-local install` again).

Every Sentinel that manages one still speaks plain HTTP to it, so the host shows as unreachable (**NOT ENCRYPTED**) until you move it over. Open the host in **Settings › SDR**, press **CHECK CERTIFICATE**, compare the fingerprint with the host's own, and trust it. The console password is kept.

- `SENTINEL_ADSB_SDR_MANAGER_API`: the ADS-B decoder's start-up tuning check can't read an HTTPS host yet. It logs that and decodes as usual.

### Settings file moved to `config/`, no live code reload (November 2026)

The live settings file is now `config/sentinel_config.json` in your Sentinel folder, and the containers run the code built into their images instead of your checkout's. Nothing to do for settings: they live in the database, and the new file is written on the first start. If you had hand edits in `backend/data/sentinel_config.json` that Sentinel never picked up, copy them across, then delete the old file.

Developing Sentinel? Add `COMPOSE_FILE=docker-compose.yml:compose.dev.yaml` to `.env` to get live reload back ([Set up for development](development/setup.md#the-dev-loop-in-docker)). If you use a `docker-compose.override.yml`, add `:docker-compose.override.yml` to the end of that line, or Compose stops reading it.

### Request guard and a fixed Docker network (October 2026)

Every service now checks each request ([Request guard](security-guard.md)), and Sentinel's Docker network has a fixed address range. The old network has to go once, before starting the new version:

```bash
docker compose down             # volumes and data are kept
docker compose up --build -d
```

- **`Pool overlaps with other one on this host`:** pick another range in `.env` (`SENTINEL_NETWORK_SUBNET`, `SENTINEL_NETWORK_HOST_ADDRESS`, `SENTINEL_GATEWAY_ADDRESS`, `SENTINEL_NETWORK_DYNAMIC_RANGE`) and run both lines again.
- **Scripts that call the API:** send `Sec-Fetch-Site: same-origin`, or they get 404 ([Who may call what](security-guard.md#who-may-call-what)).

### Radio hub renamed `radio-hub` → `radio` (October 2026)

Only if `docker volume ls` shows `…radio_hub_data`. Do it before starting the new version.

```bash
docker compose down
docker volume create --label com.docker.compose.project=sentinel \
  --label com.docker.compose.volume=radio_data sentinel_radio_data
docker run --rm -v sentinel_radio_hub_data:/from -v sentinel_radio_data:/to alpine \
  sh -c 'cp -a /from/. /to/ && cd /to && for file in radio-hub.db*; do mv "$file" "radio${file#radio-hub}"; done'
docker run --rm -v sentinel_service_credentials:/credentials alpine \
  mv /credentials/services /credentials/services-old
```

- Use your folder's name in place of `sentinel` if it differs.
- In `.env`, rename `SENTINEL_RADIO_HUB_REPLICAS` to `SENTINEL_RADIO_REPLICAS`.
- Upgrade as usual, then check `docker logs sentinel-radio`.
- Afterwards: `docker volume rm sentinel_radio_hub_data`.

### Every section is its own service (October 2026)

- Data moves itself on first start (`legacy import: copied N rows …`).
- Remove from `.env`: `SENTINEL_EXTERNAL_SERVICES`, `SENTINEL_RADIO_HUB_HOST`, `SENTINEL_JOIN_TOKEN`, `SENTINEL_DECODER_SECRET`, and section names in `COMPOSE_PROFILES`. Rename `NATS_SERVER_EXTRA_HOSTNAMES` to `SENTINEL_CORE_HOSTNAMES`.
- After a good start: `docker volume rm sentinel_nats_setup sentinel_join_token sentinel_decoder_secret`.
- Going back to an older version loses what was created since.

### Containers no longer run as root (October 2026)

Linux only: if your user isn't 1000, set `SENTINEL_RUNTIME_USER_ID` and `_GROUP_ID` in `.env`.
