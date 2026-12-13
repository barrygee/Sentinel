# ADS-B decoder (readsb)

Decodes 1090 MHz ADS-B for the AIR map's **Off Grid** mode, from a dongle that
lives on a **remote SDR host**, and publishes the result as `aircraft.json`.

It is a process of its own, `decoder adsb`, beside the main app
([Installing Sentinel](../../docs/native-install.md)). `./install.sh` builds readsb for it by default (`--decoders adsb`, or `all`; `scripts/install/decoders/build-readsb.sh`, pinned in `pins.env`). It serves its aircraft JSON on `127.0.0.1:8090`, where Off Grid AIR reads it (`ADSB_OFFGRID_URL`).

```bash
sudo sentinel decoders enable adsb      # start it now and with the rest (no sudo on macOS)
sudo sentinel decoders disable adsb     # stop it, without rebuilding
sentinel logs decoder adsb -f           # its log
```

Its supervisor is `decoder/adsb/entrypoint.py`, given its values by `sentinel_app/decoders.py`: Air's `/api/sdr/adsb/config` read from the app at `http://127.0.0.1:8080` (it needs no token: it only serves `aircraft.json`). The variables below that it reads from `sentinel.env` are named `SENTINEL_ADSB_*` there ([Configuration](../../docs/configuration.md#decoders)).

## Why it is built this way

No mainstream 1090 MHz decoder reads `rtl_tcp`. They expect either a local USB
dongle or an already-demodulated Beast/SBS feed, and here the dongle is on
another machine entirely. readsb's `ifile` device type is the seam that makes a
*remote* dongle usable: it reads raw samples from a file descriptor, which is
exactly what an `rtl_tcp` socket is once its greeting is out of the way.

```
socat TCP:<sdr-host>:<port>  →  strip 12-byte RTL0 header  →  readsb (ifile)
                                                                  ↓
                                                  aircraft.json  →  HTTP 127.0.0.1:8090
```

`rtl_tcp` opens every connection with 12 bytes — the magic `RTL0`, the tuner
type, and the gain-stage count. readsb's `ifile` input expects nothing but
samples, so those bytes are dropped; left in place they are read as I/Q and put
a burst of nonsense at the head of the stream.

readsb is built from source — a pinned commit of its `dev` branch
(`READSB_COMMIT` in `scripts/install/decoders/pins.env`) — with
`RTLSDR=no`. The dongle is reached over the network, so linking libusb/librtlsdr would
pull in drivers this decoder never uses.

## Bandwidth

This pulls **raw samples** across the network: about **4.8 MB/s — 38 Mbps —
sustained** at 2.4 MSPS, continuously, for as long as it runs.

Decoding on the Pi itself and sending JSON instead would cost a few KB/s. The
arrangement here is a deliberate trade to keep every decoder beside Sentinel; on a
constrained or metered link it is the wrong one.

## Configuration

| Variable | Meaning |
| --- | --- |
| `CONFIG_URL` | Sentinel's `/api/sdr/adsb/config`, polled for the rtl_tcp endpoint. Preferred |
| `RTL_TCP_HOST` / `RTL_TCP_PORT` | Static fallback (`SENTINEL_ADSB_RTL_TCP_HOST` / `_PORT` in `sentinel.env`) |
| `SDR_MANAGER_API_BASE` | Optional (`SENTINEL_ADSB_SDR_MANAGER_API`). Read once per source to warn about a mis-tuned dongle |
| `READSB_EXTRA_ARGS` | Extra readsb flags |
| `JSON_DIR`, `HTTP_HOST`, `HTTP_PORT` | Where readsb writes `aircraft.json` and where it is served (`127.0.0.1:8090`); fixed by `sentinel_app/decoders.py` |

The source is **re-resolved on every reconnect**, so changing the Off Grid SDR in
Sentinel's settings takes effect at the next attempt rather than needing a
restart.

## This decoder never tunes the dongle

An `rtl_tcp` client normally sets the centre frequency and sample rate itself
over the same socket. This one deliberately does not: on an SDR host those are the
operator's own per-device settings, and a client that quietly retuned them would
change what every other consumer is receiving.

Tuning is Sentinel's job, and it does it properly — it takes an enforced lease on
the device and applies **1090 MHz at 2.4 MSPS** with the claim, then renews both
for as long as AIR is open. See
[`docs/adr/0003-sentry-sdr-lock-and-tune.md`](../../docs/adr/0003-sentry-sdr-lock-and-tune.md).

If the dongle is on the wrong frequency, the decoder says so once per source
in its logs rather than leaving you to infer it from an empty map.

## Troubleshooting

```bash
sentinel logs decoder adsb -f
curl -s localhost:8090/data/aircraft.json | head
```

- **`no source to read; retrying`** — nothing is picked in Settings → AIR, and
  no `RTL_TCP_HOST` fallback is set. Expected before first configuration.
- **`"messages": 0` and an empty `aircraft` list** — the stream is arriving but
  decoding nothing. Almost always the dongle is not on 1090 MHz: open AIR off
  grid so Sentinel claims and tunes it, or check the warning the decoder logs
  at startup.
- **Pipeline restarts after 30 s with no samples** — the source stopped sending without closing the connection (e.g. the Pi rebooted or left the network). socat's inactivity timeout (`-T 30`) ends the pipeline so it reconnects instead of waiting for ever.
- **`Broken pipe` from socat** — readsb exited; the line above it says why. The
  supervisor relaunches the whole pipeline every few seconds, so an SDR host reboot
  or a briefly-dropped network heals by itself.
- **Nothing at `/data/aircraft.json`** — readsb has not written a file yet.
  It appears within a second or two of the pipeline starting.
