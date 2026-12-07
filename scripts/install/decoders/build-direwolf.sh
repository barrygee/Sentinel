#!/usr/bin/env bash
# Build Direwolf from the release pinned in pins.env, after checking the source
# tarball's SHA-256, and install the direwolf binary under <prefix>/bin with the
# lookup files it reads at startup under <prefix>/share/direwolf.
# The AIS and APRS decoders run it on a pipe; nothing here talks to a radio.
#
# The optional gpsd, hamlib, GPIO and DNS-SD integrations are switched off
# even when the machine has them, so every build links the same libraries:
# the decoders only ever demodulate a pipe. Linux needs ALSA and udev headers;
# macOS needs PortAudio and hidapi (Direwolf's CMake requires both there).
#
# Usage: build-direwolf.sh [--prefix <dir>] [--force] [--skip-prerequisites]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
parse_build_options "$@"
detect_platform

if installed_pin_matches direwolf "$DIREWOLF_VERSION $DIREWOLF_SOURCE_SHA256"; then
    report_step "Direwolf $DIREWOLF_VERSION is already installed in $install_prefix"
    exit 0
fi

install_build_prerequisites \
    build-essential cmake libasound2-dev libudev-dev ca-certificates curl \
    -- cmake portaudio hidapi

make_scratch_directory
source_archive="$scratch_directory/direwolf.tar.gz"
source_directory="$scratch_directory/direwolf"

report_step "fetching Direwolf $DIREWOLF_VERSION"
download_file "https://github.com/wb2osz/direwolf/archive/refs/tags/${DIREWOLF_VERSION}.tar.gz" "$source_archive"
verify_sha256 "$source_archive" "$DIREWOLF_SOURCE_SHA256"
mkdir -p "$source_directory"
tar -xzf "$source_archive" -C "$source_directory" --strip-components=1

report_step "building Direwolf"
cmake -S "$source_directory" -B "$source_directory/build" \
    -DCMAKE_BUILD_TYPE=Release \
    -DUNITTEST=OFF \
    -DOPTIONAL_DNSSD=OFF \
    -DCMAKE_DISABLE_FIND_PACKAGE_GPSD=ON \
    -DCMAKE_DISABLE_FIND_PACKAGE_hamlib=ON \
    -DCMAKE_DISABLE_FIND_PACKAGE_gpiod=ON
cmake --build "$source_directory/build" --target direwolf --parallel "$(parallel_job_count)"

# Only the binary and its data files: Direwolf's own install target also adds
# desktop entries, man pages and a udev rule this install does not want.
install -d "$install_prefix/bin" "$install_prefix/share/direwolf"
install -m 0755 "$source_directory/build/src/direwolf" "$install_prefix/bin/direwolf"
# Direwolf warns at startup for each of these it cannot find (they serve its
# symbol and tocalls lookups), so ship them to keep the log readable.
install -m 0644 \
    "$source_directory/data/tocalls.yaml" \
    "$source_directory/data/symbols-new.txt" \
    "$source_directory/data/symbolsX.txt" \
    "$install_prefix/share/direwolf/"

record_installed_pin direwolf "$DIREWOLF_VERSION $DIREWOLF_SOURCE_SHA256"
report_step "installed Direwolf $DIREWOLF_VERSION in $install_prefix"
