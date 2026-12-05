# APRS decoder sidecar — runs Direwolf (a software TNC) against the Sentinel
# backend's FM-demodulated PCM feed, parses the decoded packets with aprslib, and
# POSTs them to the backend so they plot on the Land map and show in the SDR
# panels.
#
# Unlike the digital-voice decoder, Direwolf is plain GPL software with no
# patent-encumbered vocoder, so nothing here is legally gated. It is still kept
# OPT-IN behind a compose profile (`--profile aprs`) so it is only built/run when
# APRS decode is actually wanted, and never built in CI. See decoder/aprs/README.md.

FROM debian:bookworm-slim

# Direwolf (the AFSK1200 / AX.25 modem + TNC) from Debian; python3 + venv for the
# aprslib-based supervisor. A venv sidesteps PEP 668 (externally-managed) so pip
# can install aprslib without touching the system interpreter.
RUN apt-get update && apt-get install -y --no-install-recommends \
        direwolf python3 python3-venv ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 aprs

RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir aprslib==0.7.2
ENV PATH="/opt/venv/bin:${PATH}"

# Direwolf opens an audio OUTPUT device even for receive-only (stdin) decode, but
# this container has no sound hardware — without a device it prints "Pointless to
# continue without audio device" and exits. Point ALSA's default PCM/CTL at the
# built-in `null` device so the output opens and is simply discarded (we only RX,
# never transmit).
RUN printf 'pcm.!default { type null }\nctl.!default { type null }\n' > /etc/asound.conf

# Direwolf refuses to start without a configuration file (it does not fall back
# to built-in defaults), so the receive-only config ships in the image and
# entrypoint.py passes it with `-c`. See direwolf.conf for the details.
COPY entrypoint.py /app/entrypoint.py
# The APRS packet parser, shared with Land's APRS-IS feed. It comes from the
# `aprs_packet` build context (docker-compose.yml / docker-bake.hcl), not this
# folder, so both read packets with the same code.
COPY --from=aprs_packet parser.py /app/aprs_packet/parser.py
COPY --from=aprs_packet __init__.py /app/aprs_packet/__init__.py
COPY direwolf.conf /app/direwolf.conf

USER aprs
WORKDIR /app

# HTTP goes to the radio hub through Sentinel's gateway on the internal compose
# network; the hub's config reply names its APRS PCM feed (7357, distinct from
# the voice feed's 7355 so both can run at once).
ENV SENTINEL_GATEWAY_URL=http://gateway:8080 \
    DECODER_CREDENTIALS_FILE=/run/service-credentials/http-credentials.json \
    DIREWOLF_CONFIG=/app/direwolf.conf

CMD ["python3", "/app/entrypoint.py"]
