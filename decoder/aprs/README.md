# APRS decoder (Direwolf)

This optional decoder decodes **APRS** — the 1200-baud AFSK / AX.25 packet mode
(144.800 MHz in Europe, 144.390 MHz in North America) — from the SDR stream and
surfaces received **stations** on the Comms map plus **structured packet rows** and
a **raw packet log** in the SDR waterfall panels.

It runs as a **separate, opt-in process**, `decoder aprs`. The main app never depends on it, and
it decodes independently of the digital-voice decoder — so both can run at once
for **concurrent voice + APRS on two dongles**.

## Installed

`./install.sh` builds Direwolf for it by default (`--decoders aprs`, or `all`; `scripts/install/decoders/build-direwolf.sh`, pinned in `pins.env`) ([Installing Sentinel](../../docs/native-install.md)).

```bash
sudo sentinel decoders enable aprs      # start it now and with the rest (no sudo on macOS)
sudo sentinel decoders disable aprs     # stop it, without rebuilding
sentinel logs decoder aprs -f           # its log
```

Its supervisor is `decoder/aprs/entrypoint.py`, given its values by `sentinel_app/decoders.py`: the hub at the app's `http://127.0.0.1:8080`, its own token from the data folder's `credentials/aprs-decoder/`. `APRS_EXTRA_ARGS` goes in `sentinel.env`.

## How it fits together

The physical RTL-SDR is reached over a single-client `rtl_tcp` connection, so the
decoder can't open its own. Instead the backend:

1. fans the existing IQ stream to a server-side FM demodulator (the same
   discriminator chain the voice decoder uses — flat audio, no de-emphasis),
2. serves the demodulated **48 kHz mono s16 PCM over TCP** on loopback (port **7357**, distinct from the voice feed's 7355 so both listen at
   once),
3. the decoder's supervisor connects to that PCM feed and **pipes it into
   Direwolf's stdin**; Direwolf decodes the AFSK1200 packets and prints them in
   TNC2 format, which the supervisor parses with **aprslib** and **POSTs** to the
   backend, which stores plottable stations and relays every packet to the
   browser.

```
rtl_tcp ─► backend (FM demod) ─PCM/TCP─► aprs-decoder (Direwolf) ─stdout─► aprslib
                                                                              │
                                          events/HTTP ◄─────────────────────┘
                                              └─► backend ─► Comms map + SDR panels
```

Unlike the voice decoder, Direwolf is plain **GPL** software with **no
patent-encumbered vocoder**, so there is nothing legally special about building
it. It is still opt-in (`./install.sh --decoders`) and never built in CI.

## Running

Build and switch it on as above. Voice and APRS decode independently, so both
can run at once on two dongles.

Then, in the SDR UI, enable **APRS** on the radio/dongle tuned to your local APRS
frequency. APRS runs in the background (independent of which radio you are
viewing), continuously feeding the Comms map; the choice is persisted and resumes
on restart.

## Environment

`sentinel_app/decoders.py` sets these; only `APRS_EXTRA_ARGS` is yours, in `sentinel.env`.

| Variable             | Default                                   | Purpose                                      |
| -------------------- | ----------------------------------------- | -------------------------------------------- |
| `SENTINEL_HUB_URL` | `http://127.0.0.1:8080` | The main app: the `active` gate (`/api/sdr/aprs/config`) is polled and packets POSTed through it |
| `DECODER_CREDENTIALS_FILE` | the data folder's `credentials/aprs-decoder/` | Its own credential, written by the main app (accepted for the `aprs` kind only) |
| `APRS_EXTRA_ARGS`    | _(unset)_                                 | Extra `direwolf` flags (space-separated)     |
| `DIREWOLF_CONFIG`    | `decoder/aprs/direwolf.conf`              | Direwolf config file passed as `-c`          |

The PCM feed's host and port aren't configured here: each config reply names
them (`pcmFeed`), using the address the radio hub registered with Sentinel.

## Troubleshooting

- **No packets, and the decoder's log (`sentinel logs decoder aprs`) repeats `launching: direwolf …` every few
  seconds.** Direwolf is exiting during startup; the supervisor now says so
  explicitly (`direwolf exited with status 1 …`) and Direwolf's own error is in
  the lines above. The usual cause is a missing or unreadable config file —
  Direwolf has no built-in defaults and calls `exit(1)` when it cannot open one,
  so `-c` (see `DIREWOLF_CONFIG`) must point at a real file.
- **`Audio input level is too low. Increase so most stations are around 50.`**
  Expected, and harmless. The backend's FM discriminator normalises to ±π
  radians, which puts a 3 kHz-deviation APRS signal around −46 dBFS. Direwolf's
  AFSK demodulator is scale-invariant (its slicers work on ratios), so decode
  performance is unaffected — only the reported level is.
- **Packets in Direwolf's output but nothing on the Comms map.** The Comms map
  plots position-bearing packets only; status, message and telemetry frames show
  in the SDR panels' raw log but have no fix to plot. Check
  `GET /api/comms/aprs/stations`, and that the station was heard within
  Settings › COMMS › APRS retention.
