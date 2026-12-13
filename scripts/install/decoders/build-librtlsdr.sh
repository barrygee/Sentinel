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
# Also keeps librtlsdr's own udev rules (rtl-sdr.rules, GPL like the rest of
# librtlsdr, so it is fetched with the source rather than copied into this
# repository) in <prefix>/share/sentinel/udev/, for install.sh to install on
# Linux: they give the plugdev group the dongles SDR Manager runs as.
#
# Usage: build-librtlsdr.sh [--prefix <dir>] [--force] [--skip-prerequisites]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
parse_build_options "$@"
detect_platform

udev_rules_file="$install_prefix/share/sentinel/udev/rtl-sdr.rules"

# An install made before the rules were kept has the pin but not the file, so
# it is rebuilt once.
if installed_pin_matches librtlsdr "$LIBRTLSDR_COMMIT" && [[ -f "$udev_rules_file" ]]; then
    report_step "librtlsdr ${LIBRTLSDR_COMMIT:0:8} is already installed in $install_prefix"
    exit 0
fi

install_build_prerequisites \
    build-essential cmake git libusb-1.0-0-dev pkg-config ca-certificates \
    -- cmake libusb pkg-config

make_scratch_directory
source_directory="$scratch_directory/librtlsdr"

report_step "fetching librtlsdr ${LIBRTLSDR_COMMIT:0:8}"
fetch_git_commit "$LIBRTLSDR_REPOSITORY" "$LIBRTLSDR_COMMIT" "$source_directory"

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
install -d "$(dirname "$udev_rules_file")"
install -m 0644 "$source_directory/rtl-sdr.rules" "$udev_rules_file"

record_installed_pin librtlsdr "$LIBRTLSDR_COMMIT"
report_step "installed librtlsdr ${LIBRTLSDR_COMMIT:0:8} in $install_prefix"
