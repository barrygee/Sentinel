# Run and maintain

Everyday commands, health, logs and backups, for Sentinel installed with `./install.sh` ([Installing Sentinel](native-install.md)). Every process and port: [Ports and services](reference/ports-and-services.md).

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

Logs go to journald on Linux (`journalctl -u 'sentinel-*'` works too) and to `logs/` in the install folder on macOS.

To run without a section, list the parts you want in `SENTINEL_COMPONENTS` in `sentinel.env`, for example `SENTINEL_COMPONENTS=air,space,sea,sdr,radio,sdr-manager-remote` leaves out Comms and the in-app guide ([Configuration](configuration.md)), then `sudo sentinel restart`.

## Health

- `sentinel status`: every process says it is running. `sentinel doctor` ends `Everything looks right.`, or gives a **Fix:** for each problem.
- `curl -s http://localhost:8080/health` answers `{"status":"ok", …}`.
- In the browser, a section that is switched off is greyed out; the rest keep working.

## What to back up

Everything is in the folder Sentinel is installed in (the checkout, `/opt/sentinel` if you followed the README): the data folder `data/`, the settings file `sentinel.env` beside `sentinel.env.example`, and on macOS the logs in `logs/`. git ignores all three, so `sentinel update` never touches them, and deleting the install folder removes every trace of Sentinel except its service files (`sentinel uninstall` removes those). An install made before they moved here had them in `/var/lib/sentinel/` and `/etc/sentinel/` (Linux) or `~/Library/Application Support/Sentinel/` and `~/Library/Logs/Sentinel/` (macOS); `./install.sh` moves them in, unless the install folder already has data.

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
cd /opt/sentinel                                              # the install folder
sudo sentinel stop
sudo tar czf ~/sentinel-backup.tgz data sentinel.env          # back up
sudo tar xzpf ~/sentinel-backup.tgz                           # restore, from the install folder
sudo sentinel start
```

On macOS, leave out `sudo`.
