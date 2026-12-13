# Digital-voice decoder (dsd-fme)

This optional decoder decodes **digital voice** protocols — P25, DMR,
NXDN, D-STAR, YSF, M17, EDACS — from the SDR stream and surfaces decoded **call
metadata** (mode, talkgroup, source ID, colour code, sync) plus **decoded voice
audio** in the Sentinel SDR UI.

It runs as a **separate, opt-in process**, `decoder voice`, beside the main app
([Installing Sentinel](../docs/native-install.md)). The main app never depends on it.

## How it fits together

The physical RTL-SDR is reached over a single-client `rtl_tcp` connection, so the
decoder can't open its own. Instead the radio hub, in the main app:

1. fans the existing IQ stream to a server-side FM demodulator,
2. serves the demodulated **48 kHz mono PCM over TCP** (the SDR++ "TCP audio
   sink" convention) on loopback,
3. `dsd-fme` connects to that PCM feed, decodes it, sends **decoded voice back
   over UDP**, and the decoder's supervisor (`decoder/entrypoint.py`) parses
   dsd-fme's log and **POSTs decoded events** to the hub, which relays both
   to the browser.

```
rtl_tcp ─► hub (FM demod) ─PCM/TCP─► decoder (dsd-fme) ─voice/UDP─► hub ─► browser
                                          └─events/HTTP─────────────► hub ─► browser
```

## ⚠️ Patent / licensing note — read before building

`dsd-fme` **requires** `mbelib` to compile (`find_package(MBE REQUIRED)`).
`mbelib` implements the **AMBE/IMBE vocoders**, which are **patent-encumbered** —
its own README states it is "provided for educational purposes only" and that
compiled objects "may be covered by one or more patents."

Consequences, by design:

- There is **no metadata-only build** of dsd-fme that omits mbelib.
- This decoder is therefore **opt-in only**: `install.sh` **never builds it
  unless you name it**, it is never built in CI, and nothing compiled is published.
- **Building it is a deliberate local action that compiles mbelib on your own
  machine.** `.gitignore` blocks any compiled `*.so`/mbelib artifact from being
  committed.

You are responsible for confirming your right to build and use these codecs in
your jurisdiction. A **license-clean alternative** is a hardware AMBE dongle —
see "Hardware AMBE dongle" below.

## Step-by-step: enabling digital decode

### 1. Build and switch it on

From the checkout, name it with every other decoder you want
(`scripts/install/decoders/build-dsd-fme.sh` builds mbelib and dsd-fme, pinned in
`pins.env`):

```bash
./install.sh --decoders aprs,ais,adsb,voice
sudo sentinel decoders enable voice      # start it now and with the rest (no sudo on macOS)
```

### 2. Use it

1. Open the app (http://localhost:8080), go to **SDR**, and start a radio.
2. Tune to a known digital channel (e.g. a DMR/P25 control or voice channel).
3. Click the **DIGITAL** button (next to REC). The decoded-events panel fills
   with mode/talkgroup/IDs/sync, and decoded **voice audio** plays.

### 3. Stop it

```bash
sudo sentinel decoders disable voice     # stop it, without rebuilding
```

## Hardware AMBE dongle (license-clean alternative)

Instead of the software mbelib vocoder, dsd-fme can use a hardware **DVSI
AMBE-3000 / USB-3000** dongle (ThumbDV, DVstick 30). The vocoder license lives in
the chip, so no patented software is relied on at runtime.

1. Plug the dongle in and find its device path (e.g. `/dev/ttyUSB0`). On Linux,
   the `sentinel` account must be allowed to open it (often through the `dialout` group).
2. Add the matching dsd-fme dongle flag to `sentinel.env`
   (`sudo sentinel config edit`), e.g. `DSD_EXTRA_ARGS=-D /dev/ttyUSB0`
   (consult `dsd-fme -h` for your version).
3. `sudo sentinel restart`.

(Note: mbelib is still compiled because dsd-fme requires it to build; the dongle
simply takes over the actual vocoding at runtime.)

## Security

The decoder authenticates its config polls and event POSTs to the radio hub
with its own credential, so nothing else on the network can inject fake decoded
calls — not even another decoder, since the hub accepts each decoder's
credential for its own kind only. **You don't set it:** the main app writes it
into the data folder's `credentials/voice-decoder/` on every start, and
`sentinel_app/decoders.py` hands the decoder its path
(`DECODER_CREDENTIALS_FILE`). The hub knows it only by its SHA-256 hash; see
`backend/platform/service_access.py`.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `DSD_EXTRA_ARGS` | `sentinel.env` | Extra `dsd-fme` flags (e.g. dongle) |
| `MBELIB_COMMIT` / `DSDFME_COMMIT` | `scripts/install/decoders/pins.env` | The upstream commits built |

The hub's ports (7355 PCM, 7356 UDP voice) are bound on `127.0.0.1`, so raw PCM
never reaches the LAN. The decoder doesn't need to be told them: the hub's
decode-config reply names both sockets (`pcmFeed`, `voiceAudioReturn`).

## Troubleshooting

- **DIGITAL on but no decoded events / "decoder offline":** the decoder isn't
  running or can't reach the hub. `sentinel decoders list` shows whether it is
  built and switched on; `sentinel logs decoder voice` shows its log. A `401` or
  `403` there means its credential doesn't match the hub's list:
  `sudo sentinel restart` brings both up to date.
- **No voice audio but metadata appears:** the channel may be encrypted, or the
  decoder may need a hardware dongle/specific flags for that protocol.
- **Log format yields no events:** dsd-fme's wording varies by version. Moving
  `DSDFME_COMMIT` can change it; adjust the patterns in `entrypoint.py` (`parse_dsd_line`).

## End-to-end verification (manual)

Automated tests cover the backend DSP/bridge and the event parser, but a true
end-to-end check needs a **real digital signal** and cannot run in CI:

1. `./install.sh --decoders voice` (plus the others you use), then
   `sudo sentinel decoders enable voice`.
2. Tune to a known DMR/P25 control channel, enable **DIGITAL**.
3. Confirm decoded-event rows populate and (for unencrypted voice) audio plays.
