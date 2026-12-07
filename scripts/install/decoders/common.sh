# shellcheck shell=bash
# Shared helpers for the native decoder build scripts in this folder. Sourced,
# never run: each build-*.sh / fetch-*.sh sources it after `set -euo pipefail`.
#
# Every script takes the same options:
#   --prefix <dir>          where bin/, lib/ and share/ go
#                           (default: <checkout>/.native, or $SENTINEL_NATIVE_PREFIX)
#   --force                 rebuild even when the installed pin already matches
#   --skip-prerequisites    do not install apt/brew packages (CI images that
#                           already have them, or an operator who manages them)
#
# Supported platforms: Linux with apt (Debian, Ubuntu, Raspberry Pi OS) on
# x86_64 or arm64, and macOS on Apple Silicon with Homebrew.

decoder_scripts_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
checkout_root="$(cd "$decoder_scripts_directory/../../.." && pwd)"

# shellcheck source=pins.env
. "$decoder_scripts_directory/pins.env"

install_prefix="${SENTINEL_NATIVE_PREFIX:-$checkout_root/.native}"
force_rebuild=0
skip_prerequisites=0

# Print an error naming the calling script and stop.
fail_build() {
    echo "$(basename "$0"): $*" >&2
    exit 1
}

# Print a progress line naming the calling script.
report_step() {
    echo "==> $(basename "$0"): $*"
}

# Read the shared options into install_prefix, force_rebuild and
# skip_prerequisites. Anything unknown is an error, so a typo never silently
# installs somewhere else.
parse_build_options() {
    while (($# > 0)); do
        case "$1" in
            --prefix)
                (($# >= 2)) || fail_build "--prefix needs a directory"
                install_prefix="$2"
                shift 2
                ;;
            --prefix=*)
                install_prefix="${1#--prefix=}"
                shift
                ;;
            --force)
                force_rebuild=1
                shift
                ;;
            --skip-prerequisites)
                skip_prerequisites=1
                shift
                ;;
            -h | --help)
                # The comment block under the shebang is the script's help.
                awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
                exit 0
                ;;
            *)
                fail_build "unknown option: $1 (try --help)"
                ;;
        esac
    done
    [[ -n "$install_prefix" ]] || fail_build "--prefix must not be empty"
    mkdir -p "$install_prefix"
    install_prefix="$(cd "$install_prefix" && pwd)"
}

# Set platform_os (linux|darwin) and platform_arch (x86_64|arm64), or stop on
# a platform the pins do not cover.
detect_platform() {
    case "$(uname -s)" in
        Linux) platform_os=linux ;;
        Darwin) platform_os=darwin ;;
        *) fail_build "unsupported operating system: $(uname -s)" ;;
    esac
    case "$(uname -m)" in
        x86_64 | amd64) platform_arch=x86_64 ;;
        aarch64 | arm64) platform_arch=arm64 ;;
        *) fail_build "unsupported CPU architecture: $(uname -m)" ;;
    esac
    if [[ "$platform_os" == darwin && "$platform_arch" != arm64 ]]; then
        fail_build "macOS is supported on Apple Silicon only"
    fi
}

# How many compile jobs to run at once.
parallel_job_count() {
    if command -v nproc >/dev/null 2>&1; then
        nproc
    else
        sysctl -n hw.ncpu
    fi
}

# Run a command as root: directly when already root, otherwise through sudo.
run_as_root() {
    if ((EUID == 0)); then
        "$@"
    elif command -v sudo >/dev/null 2>&1; then
        sudo "$@"
    else
        fail_build "need root (or sudo) to run: $*"
    fi
}

# Install the build's packages: the apt names before `--`, the Homebrew names
# after it. Only missing packages are installed, so a machine that already has
# them needs neither sudo nor the network.
install_build_prerequisites() {
    local apt_packages=() brew_packages=() reading_brew=0 package_name
    for package_name in "$@"; do
        if [[ "$package_name" == "--" ]]; then
            reading_brew=1
        elif ((reading_brew)); then
            brew_packages+=("$package_name")
        else
            apt_packages+=("$package_name")
        fi
    done
    ((skip_prerequisites)) && return 0

    local missing_packages=()
    if [[ "$platform_os" == linux ]]; then
        command -v apt-get >/dev/null 2>&1 \
            || fail_build "no apt-get: install these yourself, then rerun with --skip-prerequisites: ${apt_packages[*]}"
        for package_name in "${apt_packages[@]}"; do
            dpkg-query -W -f='${Status}' "$package_name" 2>/dev/null | grep -q "install ok installed" \
                || missing_packages+=("$package_name")
        done
        ((${#missing_packages[@]} == 0)) && return 0
        report_step "installing ${missing_packages[*]}"
        run_as_root apt-get update -q
        run_as_root env DEBIAN_FRONTEND=noninteractive \
            apt-get install -y -q --no-install-recommends "${missing_packages[@]}"
    else
        command -v brew >/dev/null 2>&1 \
            || fail_build "Homebrew is required on macOS: https://brew.sh"
        ((${#brew_packages[@]} == 0)) && return 0
        for package_name in "${brew_packages[@]}"; do
            brew list --formula "$package_name" >/dev/null 2>&1 || missing_packages+=("$package_name")
        done
        ((${#missing_packages[@]} == 0)) && return 0
        report_step "installing ${missing_packages[*]}"
        brew install "${missing_packages[@]}"
    fi
}

# Stop unless the file's SHA-256 is the expected one. Linux has sha256sum,
# macOS has shasum; both print the digest first.
verify_sha256() {
    local file_path="$1" expected_digest="$2" actual_digest
    if command -v sha256sum >/dev/null 2>&1; then
        actual_digest="$(sha256sum "$file_path" | cut -d' ' -f1)"
    else
        actual_digest="$(shasum -a 256 "$file_path" | cut -d' ' -f1)"
    fi
    [[ "$actual_digest" == "$expected_digest" ]] \
        || fail_build "SHA-256 mismatch for $(basename "$file_path"): expected $expected_digest, got $actual_digest"
}

# Download a URL to a file, failing on any HTTP error.
download_file() {
    curl --fail --silent --show-error --location --retry 3 --output "$2" "$1"
}

# A scratch directory removed when the script exits, however it exits.
make_scratch_directory() {
    scratch_directory="$(mktemp -d "${TMPDIR:-/tmp}/sentinel-decoder-build.XXXXXX")"
    # Expanded now on purpose: the trap must remove this directory even if the
    # variable changes later.
    # shellcheck disable=SC2064
    trap "rm -rf '$scratch_directory'" EXIT
}

# Where a component records the pin it was built from.
installed_pin_file() {
    echo "$install_prefix/share/sentinel/pins/$1"
}

# True when the component is already installed from this exact pin, so a
# rerun (or `sentinel update` with no pin change) skips the build.
installed_pin_matches() {
    local pin_file
    pin_file="$(installed_pin_file "$1")"
    ((force_rebuild == 0)) && [[ -f "$pin_file" && "$(cat "$pin_file")" == "$2" ]]
}

# Record the pin a component was built from. Written last, so a failed build
# leaves no record and the next run tries again.
record_installed_pin() {
    local pin_file
    pin_file="$(installed_pin_file "$1")"
    mkdir -p "$(dirname "$pin_file")"
    echo "$2" >"$pin_file"
}

# Shallow-fetch one commit of a git repository into a new directory.
# `git clone --branch` takes only a branch or tag, and a full clone just to
# check out one commit downloads the whole history.
fetch_git_commit() {
    local repository_url="$1" commit="$2" source_directory="$3"
    git init -q "$source_directory"
    git -C "$source_directory" fetch -q --depth 1 "$repository_url" "$commit"
    git -C "$source_directory" checkout -q FETCH_HEAD
}
