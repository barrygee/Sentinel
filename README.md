# Sentinel

Every Sentinel section in one app, off grid:

- **Air:** aircraft heard by your own ADS-B receiver.
- **Space:** satellites, their tracks and their passes over you.
- **Sea:** ships heard by your own AIS receiver.
- **Comms:** APRS stations, UK repeaters and the MeshCore mesh.
- **SDR:** a receiver for your RTL-SDR dongles, with a waterfall, recordings and decoders.

It reads no live feeds from the internet. It downloads satellite orbits, map areas and a newer repeater list only when you ask.

This repo has no section code of its own. It mounts the section apps ([Air](https://github.com/barrygee/sentinel-air), [Space](https://github.com/barrygee/sentinel-space), [Sea](https://github.com/barrygee/sentinel-sea), [Comms](https://github.com/barrygee/sentinel-comms) and [SDR](https://github.com/barrygee/sentinel-sdr)) on [sentinel-platform](https://github.com/barrygee/sentinel-platform). If you want only one section, install its own app instead. Together the sections do more: a satellite pass or a repeater can tune a radio in SDR.

## Install

You need Git, and one of:

- **Linux:** Debian, Ubuntu or Raspberry Pi OS 64-bit, on x86_64 or arm64.
- **Mac:** Apple Silicon, with [Homebrew](https://brew.sh).

Run these as yourself, not with `sudo`. `install.sh` asks for your password when a step needs it:

```bash
sudo mkdir -p /opt/sentinel && sudo chown "$USER" /opt/sentinel
git clone https://github.com/barrygee/sentinel.git /opt/sentinel
cd /opt/sentinel
./install.sh
```

Open **http://localhost:8160**. From another device, use this computer's address instead, such as `http://192.168.1.20:8160`.

The first install takes longest, as it builds the APRS, AIS and ADS-B decoders and the dongle driver. `./install.sh --help` lists the options, including the voice decoder, which is built only when you ask for it. [Installing Sentinel](https://github.com/barrygee/sentinel-platform/blob/main/docs/native-install.md) explains them.

The [Getting started guide](docs/getting-started.md) covers the first settings, step by step. It is also inside the app, at `/getting-started/`.

### Already have an older one?

- **It was called `sentinel-suite`:** run `sentinel-suite update`. That replaces its services and command with `sentinel`, and keeps your data, settings and decoders. Its folder can keep its old name.
- **The original Sentinel, now [sentinel-archived](https://github.com/barrygee/sentinel-archived):** run `sentinel uninstall --keep-data` (with `sudo` on Linux), then rename its folder if it is `/opt/sentinel`. Then install as above. Its data isn't brought over.

## Your dongles

SDR Manager looks after the dongles. **One runs on each computer**, on port 8000, started by the first Sentinel app installed that uses a radio.

- **Sentinel runs it:** the dongles are under **SDR › DEVICES › This machine**. Set a password under **App Settings › ACCESS › SDR Manager Password**, name a dongle with its pencil, then press **ADD** beside it.
- **Another Sentinel app already runs it:** set the dongles up there. In Sentinel, press **+ ADD A NEW SENTINEL HOST** and give `127.0.0.1`, port 8000 and that app's SDR Manager password. Compare the certificate fingerprint with the one in that app, under **App Settings › ACCESS › Secure Connection**, and press **TRUST AND ADD**. Then press **ADD** beside the dongle.
- **A dongle on another computer:** add that computer the same way, by its address.

**A dongle does one job at a time.** To follow aircraft, ships and APRS together and still listen in SDR, use a dongle for each.

## Everyday use

On Linux, put `sudo` before the commands marked *. On a Mac, none need it.

| To | Run |
|---|---|
| Start, stop or restart * | `sentinel start`, `sentinel stop`, `sentinel restart` |
| See whether it is running | `sentinel status` |
| Find out what is wrong | `sentinel doctor` |
| Read the log | `sentinel logs` |
| Change a setting in `sentinel.env` * | `sentinel config edit`, then `sentinel restart` |
| Update | `sentinel update` |

**Backup:** your data is in `data/` and `sentinel.env`, in the install folder. Stop the app before you copy them.

**HTTPS:** the page is also on `https://localhost:8162`. Each device must trust its certificate once: follow [HTTPS](https://github.com/barrygee/sentinel-platform/blob/main/docs/https.md), using port 8162 where it says 8444 and 8160 where it says 8080.

**Beside other Sentinel apps:** Sentinel has its own command, services, data and ports (8160 to 8169). It shares no data with the section apps. It can't run beside the original Sentinel, which has the same command and service names.

## Uninstall

This deletes your data and settings too. Add `--keep-data` to keep them.

```bash
sentinel uninstall             # on Linux: sudo sentinel uninstall
sudo rm /usr/local/bin/sentinel
```

Then delete `/opt/sentinel`, unless you kept your data, which is in it. On Linux the `sentinel` account stays, as other Sentinel apps may use it.

## Development

You need [uv](https://docs.astral.sh/uv/) and Node 24 or 25. Work in a separate clone from the installed one.

```bash
git clone https://github.com/barrygee/sentinel.git
cd sentinel
git submodule update --init
uv sync
npm ci
```

Don't add `--recursive`: the sections' own platform submodules must stay empty.

| Task | Command |
|---|---|
| Run it | `uv run sentinel dev`, then open http://127.0.0.1:8160 |
| Hot reload for the web app | `npm run dev` as well, then open http://localhost:5173 |
| Build the web app | `npm run build`, then commit `spa-dist/` |
| Backend tests and checks | `uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .` |
| Web tests and checks | `npm run lint`, `npm run typecheck`, `npm test` |
| Browser and accessibility tests | `npx playwright install chromium` once, then `npm run test:e2e`. They test `spa-dist/`, so build first |
| Update [the list of who may call each API route](docs/reference/api-access-matrix.md) | `PYTHONPATH=sentinel uv run python scripts/api_access_matrix.py` |

- **Deployment build:** none beyond `npm run build`. `./install.sh` serves the committed `spa-dist/`, so installing needs no Node.
- **Database:** SQLite. The app creates and updates its tables when it starts, so there is no migration step.
- **Docker:** not used. The app runs directly on the machine, under systemd or launchd.

Change a section or the platform in its own repo, then move its pin here. [CLAUDE.md](CLAUDE.md) says how.

## Licence and disclaimer

Open source under the [Apache License 2.0](LICENSE). Copyright 2026 Barry Gee and the Sentinel contributors. Keep the [NOTICE](NOTICE) file with any copy you share; it also lists the third-party software and data. One part has another licence: the APRS decoder, in the platform, is under the GPL v3 or later.

Provided "as is", without warranty of any kind. Positions and data may be delayed, inaccurate or incomplete: **do not use Sentinel for navigation, collision avoidance or any safety-of-life purpose.** Make sure your use of radio follows the law where you are.
