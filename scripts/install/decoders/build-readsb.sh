#!/usr/bin/env bash
# Build readsb from the commit pinned in pins.env and install the readsb binary
# under <prefix>/bin. The ADS-B decoder feeds it a remote dongle's raw I/Q
# from rtl_tcp through readsb's `ifile` input and serves its aircraft.json.
#
# RTL-SDR support is compiled out (RTLSDR=no), as in the Docker image: the
# dongle belongs to the SDR Manager, and readsb only ever reads a pipe.
# readsb's interactive ncurses display stays in, because its Makefile builds
# it by default and the Docker image has it too.
#
# Usage: build-readsb.sh [--prefix <dir>] [--force] [--skip-prerequisites]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
parse_build_options "$@"
detect_platform

if installed_pin_matches readsb "$READSB_COMMIT"; then
    report_step "readsb ${READSB_COMMIT:0:8} is already installed in $install_prefix"
    exit 0
fi

install_build_prerequisites \
    build-essential git pkg-config ca-certificates \
    libncurses-dev zlib1g-dev libzstd-dev \
    -- zstd

make_scratch_directory
source_directory="$scratch_directory/readsb"

report_step "fetching readsb ${READSB_COMMIT:0:8}"
fetch_git_commit "$READSB_REPOSITORY" "$READSB_COMMIT" "$source_directory"

report_step "building readsb"
# Its Makefile reads the git checkout for the version string, so it must run
# inside the fetched repository.
make -C "$source_directory" RTLSDR=no OPTIMIZE="-O2" -j"$(parallel_job_count)"

install -d "$install_prefix/bin"
install -m 0755 "$source_directory/readsb" "$install_prefix/bin/readsb"
strip "$install_prefix/bin/readsb"

record_installed_pin readsb "$READSB_COMMIT"
report_step "installed readsb ${READSB_COMMIT:0:8} in $install_prefix"
