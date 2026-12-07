#!/usr/bin/env bash
# Download the go-pmtiles release pinned in pins.env for this machine, check
# its SHA-256, and install the pmtiles binary under <prefix>/bin. Offline map
# region downloads run `pmtiles extract`. A prebuilt binary, so nothing compiles.
#
# Covers Linux x86_64, Linux arm64 and macOS on Apple Silicon.
#
# Usage: fetch-pmtiles.sh [--prefix <dir>] [--force] [--skip-prerequisites]
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/common.sh"
parse_build_options "$@"
detect_platform

# The release names its assets differently per OS: a tarball with an
# underscore on Linux, a zip with a hyphen on macOS.
case "$platform_os-$platform_arch" in
    linux-x86_64)
        release_asset="go-pmtiles_${PMTILES_VERSION}_Linux_x86_64.tar.gz"
        expected_digest="$PMTILES_LINUX_X86_64_SHA256"
        ;;
    linux-arm64)
        release_asset="go-pmtiles_${PMTILES_VERSION}_Linux_arm64.tar.gz"
        expected_digest="$PMTILES_LINUX_ARM64_SHA256"
        ;;
    darwin-arm64)
        release_asset="go-pmtiles-${PMTILES_VERSION}_Darwin_arm64.zip"
        expected_digest="$PMTILES_DARWIN_ARM64_SHA256"
        ;;
esac

if installed_pin_matches pmtiles "$PMTILES_VERSION $expected_digest"; then
    report_step "go-pmtiles $PMTILES_VERSION is already installed in $install_prefix"
    exit 0
fi

install_build_prerequisites ca-certificates curl unzip --

make_scratch_directory
report_step "fetching go-pmtiles $PMTILES_VERSION ($release_asset)"
download_file "https://github.com/protomaps/go-pmtiles/releases/download/v${PMTILES_VERSION}/${release_asset}" \
    "$scratch_directory/$release_asset"
verify_sha256 "$scratch_directory/$release_asset" "$expected_digest"

if [[ "$release_asset" == *.zip ]]; then
    unzip -q "$scratch_directory/$release_asset" pmtiles -d "$scratch_directory"
else
    tar -xzf "$scratch_directory/$release_asset" -C "$scratch_directory" pmtiles
fi
install -d "$install_prefix/bin"
install -m 0755 "$scratch_directory/pmtiles" "$install_prefix/bin/pmtiles"

record_installed_pin pmtiles "$PMTILES_VERSION $expected_digest"
report_step "installed go-pmtiles $PMTILES_VERSION in $install_prefix"
