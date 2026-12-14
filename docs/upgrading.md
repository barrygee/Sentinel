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

## One-off steps

Check these for anything newer than your copy (`git log -1 --format=%cd`).

### Ships from Open Waters (December 2026)

Sea's online ships now come from [Open Waters](https://openwaters.io/ais/), because the old feed shuts down on 31 Dec 2026. An install set up before 14 December 2026 keeps the old feed's address, so Sea online stops showing ships. To fix it, go to **Settings › SEA › Data Source**, set the online URL to `wss://ais.openwaters.io/v1/stream`, then click **APPLY CHANGES**. A key saved for the old feed isn't used.

No token is needed. To widen the area, add one under **SEA › Open Waters Token (optional)** ([Getting started](getting-started/full-sentinel.md#7-see-ships)).

### The web page over HTTPS (November 2026)

Sentinel now serves its page over HTTPS on port 8444 too, with a certificate from its own certificate authority. Nothing changes until you use it: plain HTTP on 8080 keeps working. To open it from other devices, set `SENTINEL_WEB_HOSTNAMES` and install the certificate authority on each device ([HTTPS](https.md)).

### SDR Manager serves HTTPS (November 2026)

SDR Manager on each SDR host now serves HTTPS on port 8000, so other Sentinels' console passwords no longer cross the network readable. Upgrade the SDR hosts as usual: `sentinel update` issues the certificate.

Every Sentinel that manages one still speaks plain HTTP to it, so the host shows as unreachable (**NOT ENCRYPTED**) until you move it over. Open the host in **Settings › SDR**, press **CHECK CERTIFICATE**, compare the fingerprint with the host's own, and trust it. The console password is kept.

- `SENTINEL_ADSB_SDR_MANAGER_API`: the ADS-B decoder's start-up tuning check can't read an HTTPS host yet. It logs that and decodes as usual.
