# Upgrade

## Update

```bash
sentinel update                   # as yourself, without sudo
sentinel status                   # every process running
```

`sentinel update` runs `git pull --ff-only` in the checkout. If that brought anything new, it runs `./install.sh --reuse-options`, which rebuilds only what moved, rewrites the services and restarts everything on the new code; otherwise it does nothing. Then hard-reload the browser (Ctrl+Shift+R, Cmd+Shift+R on macOS). Data is kept; the database updates itself.

- **What changed:** the [changelog](https://github.com/barrygee/Sentinel/blob/main/CHANGELOG.md), or `CHANGELOG.md` in your copy.
- **Want a way back?** [Back up](operations.md#back-up-or-restore-the-data-folder) first.
- **Go back:** `git checkout <commit>`, then `./install.sh --reuse-options`. Return with `git checkout main`, then `sentinel update`.

## Moving from Docker to the native install

Sentinel no longer runs in Docker ([Installing Sentinel](native-install.md)); v0.1.0 was the last release that did. `sentinel import-docker` brings a Docker install's data across. Docker is only read: its volumes are left as they were.

Is your Docker install older than v0.1.0 (`git describe --tags` in its checkout)? Bring it up to v0.1.0 first, in Docker, following the one-off steps in that version's guide (`git checkout v0.1.0`, then `docs/upgrading.md`), so its volumes are in the layout the import reads. Then:

1. Stop the stack, keeping its volumes (`stop`, not `down -v`):

    ```bash
    docker compose stop
    ```

2. Install natively, from the same checkout after `git checkout main && git pull`, or from a new one ([Install](native-install.md#install)):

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

It refuses, writing nothing, while the Docker stack or native Sentinel is running. Once the native install works, you can remove the Docker volumes (`docker volume ls` lists them, `docker volume rm` removes one) and images.

## One-off steps

Check these for anything newer than your copy (`git log -1 --format=%cd`).

### The web page over HTTPS (November 2026)

Sentinel now serves its page over HTTPS on port 8444 too, with a certificate from its own certificate authority. Nothing changes until you use it: plain HTTP on 8080 keeps working. To open it from other devices, set `SENTINEL_WEB_HOSTNAMES` and install the certificate authority on each device ([HTTPS](https.md)).

### SDR Manager serves HTTPS (November 2026)

SDR Manager on each SDR host now serves HTTPS on port 8000, so other Sentinels' console passwords no longer cross the network readable. Upgrade the SDR hosts as usual: `sentinel update` issues the certificate.

Every Sentinel that manages one still speaks plain HTTP to it, so the host shows as unreachable (**NOT ENCRYPTED**) until you move it over. Open the host in **Settings › SDR**, press **CHECK CERTIFICATE**, compare the fingerprint with the host's own, and trust it. The console password is kept.

- `SENTINEL_ADSB_SDR_MANAGER_API`: the ADS-B decoder's start-up tuning check can't read an HTTPS host yet. It logs that and decodes as usual.
