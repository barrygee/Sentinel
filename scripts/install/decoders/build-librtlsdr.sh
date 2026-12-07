#!/usr/bin/env bash
# Build librtlsdr from the commit pinned in pins.env and install rtl_tcp,
# rtl_eeprom, rtl_test, rtl_sdr and the shared library under the prefix.
# The SDR Manager runs these tools and loads the library.
#
# Built with kernel-driver detach on, so rtl_tcp can unhook the DVB driver at
# runtime, as a second line of defence behind the driver blacklist. The
# binaries carry an rpath to <prefix>/lib, so they find this librtlsdr rather
# than any other copy on the machine.
#
# Usage: build-librtlsdr.sh [--prefix <dir>] [--force] [--skip-prerequisites]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
parse_build_options "$@"
detect_platform

if installed_pin_matches librtlsdr "$LIBRTLSDR_COMMIT"; then
    report_step "librtlsdr ${LIBRTLSDR_COMMIT:0:8} is already installed in $install_prefix"
    exit 0
fi

install_build_prerequisites \
    build-essential cmake git libusb-1.0-0-dev pkg-config ca-certificates \
    -- cmake libusb pkg-config

make_scratch_directory
source_directory="$scratch_directory/librtlsdr"

# Fetched by commit, shallow: `git clone --branch` takes only a branch or tag,
# and a full clone just to check out one commit downloads the whole history.
report_step "fetching librtlsdr ${LIBRTLSDR_COMMIT:0:8}"
git init -q "$source_directory"
git -C "$source_directory" fetch -q --depth 1 "$LIBRTLSDR_REPOSITORY" "$LIBRTLSDR_COMMIT"
git -C "$source_directory" checkout -q FETCH_HEAD

report_step "building librtlsdr"
cmake -S "$source_directory" -B "$source_directory/build" \
    -DCMAKE_BUILD_TYPE=Release \
    -DDETACH_KERNEL_DRIVER=ON \
    -DINSTALL_UDEV_RULES=OFF \
    -DCMAKE_INSTALL_PREFIX="$install_prefix" \
    -DCMAKE_INSTALL_LIBDIR=lib \
    -DCMAKE_INSTALL_RPATH="$install_prefix/lib" \
    -DCMAKE_INSTALL_NAME_DIR="$install_prefix/lib"
cmake --build "$source_directory/build" --parallel "$(parallel_job_count)"
cmake --install "$source_directory/build"

record_installed_pin librtlsdr "$LIBRTLSDR_COMMIT"
report_step "installed librtlsdr ${LIBRTLSDR_COMMIT:0:8} in $install_prefix"
