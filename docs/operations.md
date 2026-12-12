# Run and maintain

Everyday commands, health, logs and backups, for Sentinel installed with `./install.sh` ([Installing Sentinel](native-install.md)) and for Sentinel in Docker. Every process and port: [Ports and services](reference/ports-and-services.md).

## Commands

On Linux, the commands that change the services need `sudo`; on macOS, none do.

```bash
sudo sentinel start                           # start every process
sudo sentinel stop                            # stop them; data is kept
sudo sentinel restart                         # restart, or apply a change to sentinel.env
sentinel status                               # one line per process; exits 3 unless all are running
sentinel doctor                               # check every part, with a fix for each problem
sentinel logs -f                              # follow the main app's log
sentinel logs sdr-manager-local -n 200        # SDR Manager's last 200 lines
sentinel logs decoder aprs                    # one decoder's log
sudo sentinel config edit                     # open sentinel.env (sentinel config path says where it is)
sudo sentinel decoders disable aprs           # stop a decoder, and don't start it with the rest
sentinel decoders list                        # which decoders are built and switched on
```

Logs go to journald on Linux (`journalctl -u 'sentinel-*'` works too) and to `~/Library/Logs/Sentinel/` on macOS.

To run without a section, list the parts you want in `SENTINEL_COMPONENTS` in `sentinel.env`, for example `SENTINEL_COMPONENTS=air,space,sea,sdr,radio,sdr-manager-remote` leaves out Land and the in-app guide ([Configuration](configuration.md)), then `sudo sentinel restart`.

## Health

- `sentinel status`: every process says it is running. `sentinel doctor` ends `Everything looks right.`, or gives a **Fix:** for each problem.
- `curl -s http://localhost:8080/health` answers `{"status":"ok", …}`.
- In the browser, a section that is switched off is greyed out; the rest keep working.

## What to back up

Everything is in Sentinel's data folder: `/var/lib/sentinel/` on Linux, `~/Library/Application Support/Sentinel/` on macOS. Its settings file, `sentinel.env`, is `/etc/sentinel/sentinel.env` on Linux and in the data folder on macOS.

| In the data folder | Holds | Back up |
|---|---|---|
| `sentinel.db` | Settings, alerts, offline map regions, frequencies, SDR hosts and their console passwords, caches | Yes (store safely) |
| `sdr-manager-local/` | This computer's dongle settings and console password | Yes |
| `recordings/` | Recording files | If you want them |
| `tiles/` | Downloaded offline maps | Only to save downloading them again |
| `config/`, `data-files/` | The live settings file, edited data files | Yes |
| `credentials/` | Certificates and logins | Yes, if other Sentinels trust this one: a new certificate authority means trusting it again |

For settings alone: **Settings › App Settings › CONFIGURATION › Export All Settings**.

## Back up or restore the data folder

Stop Sentinel first, so the databases are not being written:

```bash
sudo sentinel stop
sudo tar czf ~/sentinel-backup.tgz -C /var/lib sentinel     # back up (Linux)
sudo cp /etc/sentinel/sentinel.env ~/sentinel.env.backup      # and its settings file
sudo tar xzpf ~/sentinel-backup.tgz -C /var/lib               # restore (Linux)
sudo sentinel start
```

On macOS, leave out `sudo`, use `-C ~/Library/Application\ Support` in both `tar` lines, and skip the `cp`: `sentinel.env` is inside the data folder there.

## In Docker

### Commands

```bash
docker compose up -d                          # start, or apply a change
docker compose up -d --build                  # after an upgrade
docker compose up -d --scale land=0           # without a section (repeat on every up)
docker compose up -d --scale docs=0           # without the in-app guide
docker compose ps                             # what runs, and whether it is healthy
docker compose logs -f app sea                # follow logs
docker compose logs --since 10m radio         # recent logs
docker compose restart sea                    # restart one service
docker compose down                           # stop; data is kept
docker compose down -v                        # stop and DELETE every volume
```

Decoders are in profiles: `docker compose --profile all logs aprs-decoder`.

### Health

- `docker compose ps`: every Sentinel service says **(healthy)**. **(health: starting)** means it is waiting for core.
- Decoders say **Up**. `service-credentials` runs once and says **Exited (0)** (`ps -a`).
- `curl -s http://localhost:8080/health` answers `{"status":"ok", …}`.

A healthy start, per section:

```text
sea service startup: waiting for core to answer (…)          # only if it started first
sea service startup: connected to core at http://app:8000 after 4.2 s
event bus connected to NATS at tls://nats:4222
registration: sea registered with core at http://app:8000
```

### What to back up

Volumes are named `<folder>_<volume>`, such as `sentinel_sdr_data`. List them with `docker volume ls`.

| Volume | Holds | Back up |
|---|---|---|
| `sentinel_db` | Settings, alerts, offline maps | Yes |
| `sdr_data` | Frequencies, groups, ranges, recording details | Yes |
| `sdr_recordings` | Recording files | If you want them |
| `sdr_manager_remote_data` | SDR hosts and their console passwords | Yes (store safely) |
| `sdr_manager_local_data` | This computer's dongle settings and console password (Linux; a Mac keeps them in `~/Library/Application Support/Sentinel/sdr-manager-local`) | Yes |
| `air_data`, `sea_data`, `land_data`, `space_data` | Caches | Only for off grid |
| `service_credentials` | Certificates and logins | No: recreated |

### Back up or restore a volume

Stop Sentinel first. The commands use `alpine` (`docker pull alpine` now if you may be offline later).

```bash
docker compose down
docker run --rm -v sentinel_sdr_data:/data -v "$PWD":/backup alpine tar czf /backup/sdr_data.tgz -C /data .   # back up
docker run --rm -v sentinel_sdr_data:/data -v "$PWD":/backup alpine tar xzf /backup/sdr_data.tgz -C /data     # restore into an empty volume
docker compose up -d
```

### Developer commands

```bash
docker compose up -d --build --no-deps sea    # rebuild one without restarting core
docker compose exec sea sh                    # a shell inside a service
docker compose config sea                     # what a service will receive
```

To move a Docker install to the native one: [Moving from Docker](upgrading.md#moving-from-docker-to-the-native-install).
