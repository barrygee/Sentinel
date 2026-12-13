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

## Moving from Docker

To bring an old Docker install's data across: [Moving from Docker](upgrading.md#moving-from-docker-to-the-native-install).
