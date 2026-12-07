#!/usr/bin/env bash
# Build mbelib and dsd-fme from the commits pinned in pins.env, and install the
# dsd-fme binary under <prefix>/bin with libmbe under <prefix>/lib. The voice
# decoder runs dsd-fme on the radio hub's PCM feed.
#
# Opt-in. dsd-fme cannot build without mbelib, which implements the AMBE/IMBE
# vocoders: patent-encumbered, and "for educational purposes only" in its own
# README. Running this script compiles mbelib on this machine, which is a
# deliberate choice for the operator to make; nothing installs it by default.
#
# The decoder only reads PCM over TCP, so dsd-fme is built without its RTL-SDR
# input and without Codec2, even when the machine has them, so every build
# links the same libraries. It still needs PulseAudio and ncurses, which its
# CMake requires. dsd-fme carries an rpath to <prefix>/lib, so it loads this
# libmbe rather than any other copy on the machine.
#
# Usage: build-dsd-fme.sh [--prefix <dir>] [--force] [--skip-prerequisites]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
parse_build_options "$@"
detect_platform

# dsd-fme's pin names the mbelib it was built against too, so moving either
# pin rebuilds dsd-fme.
dsd_fme_pin="$DSDFME_COMMIT $MBELIB_COMMIT"
if installed_pin_matches dsd-fme "$dsd_fme_pin"; then
    report_step "dsd-fme ${DSDFME_COMMIT:0:8} is already installed in $install_prefix"
    exit 0
fi

install_build_prerequisites \
    build-essential cmake git pkg-config ca-certificates \
    libsndfile1-dev libncurses-dev libpulse-dev \
    -- cmake pkg-config libsndfile ncurses pulseaudio

make_scratch_directory

if installed_pin_matches mbelib "$MBELIB_COMMIT"; then
    report_step "mbelib ${MBELIB_COMMIT:0:8} is already installed in $install_prefix"
else
    mbelib_directory="$scratch_directory/mbelib"
    report_step "fetching mbelib ${MBELIB_COMMIT:0:8}"
    fetch_git_commit "$MBELIB_REPOSITORY" "$MBELIB_COMMIT" "$mbelib_directory"

    report_step "building mbelib"
    # DISABLE_TEST: its test suite downloads GoogleTest at configure time.
    # CMAKE_POLICY_VERSION_MINIMUM: mbelib asks for CMake 2.6 policies, which
    # CMake 4 (Homebrew) refuses outright; older CMake ignores the setting.
    cmake -S "$mbelib_directory" -B "$mbelib_directory/build" \
        -DCMAKE_BUILD_TYPE=Release \
        -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
        -DDISABLE_TEST=ON \
        -DCMAKE_INSTALL_PREFIX="$install_prefix" \
        -DCMAKE_INSTALL_LIBDIR=lib \
        -DCMAKE_INSTALL_NAME_DIR="$install_prefix/lib"
    cmake --build "$mbelib_directory/build" --parallel "$(parallel_job_count)"
    cmake --install "$mbelib_directory/build"
    record_installed_pin mbelib "$MBELIB_COMMIT"
fi

dsd_fme_directory="$scratch_directory/dsd-fme"
report_step "fetching dsd-fme ${DSDFME_COMMIT:0:8}"
fetch_git_commit "$DSDFME_REPOSITORY" "$DSDFME_COMMIT" "$dsd_fme_directory"

report_step "building dsd-fme"
# CMAKE_PREFIX_PATH points its FindMBE at the libmbe just installed. On macOS
# it also names Homebrew's ncurses: dsd-fme needs the wide-character curses
# headers, which the macOS SDK lacks, and that formula is keg-only.
cmake_prefix_path="$install_prefix"
if [[ "$platform_os" == darwin ]]; then
    cmake_prefix_path="$cmake_prefix_path;$(brew --prefix ncurses)"
fi
# HELP2MAN_FOUND is pre-set to not-found so a machine with help2man does not
# generate a man page this install never ships.
cmake -S "$dsd_fme_directory" -B "$dsd_fme_directory/build" \
    -DCMAKE_BUILD_TYPE=Release \
    -DCMAKE_PREFIX_PATH="$cmake_prefix_path" \
    -DCMAKE_INSTALL_RPATH="$install_prefix/lib" \
    -DCMAKE_BUILD_WITH_INSTALL_RPATH=ON \
    -DCMAKE_DISABLE_FIND_PACKAGE_RTLSDR=ON \
    -DCMAKE_DISABLE_FIND_PACKAGE_CODEC2=ON \
    -DHELP2MAN_FOUND=HELP2MAN_FOUND-NOTFOUND
cmake --build "$dsd_fme_directory/build" --target dsd-fme --parallel "$(parallel_job_count)"

install -d "$install_prefix/bin"
install -m 0755 "$dsd_fme_directory/build/dsd-fme" "$install_prefix/bin/dsd-fme"

record_installed_pin dsd-fme "$dsd_fme_pin"
report_step "installed dsd-fme ${DSDFME_COMMIT:0:8} (mbelib ${MBELIB_COMMIT:0:8}) in $install_prefix"
