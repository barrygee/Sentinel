#!/usr/bin/env bash
# Install Sentinel on this machine without Docker (ADR 0009), from this checkout.
#
# Run it as yourself, not with sudo: it asks for sudo when a step changes the
# system. It is safe to run again; each step does only what is missing.
#
#   1. uv, and a Python 3.12 that uv keeps, both inside the checkout's .native/
#      (UV_PYTHON_INSTALL_DIR), never in a home folder the service account
#      can't enter;
#   2. the backend's packages: uv sync --frozen --no-dev --group decoders;
#   3. rtl_tcp and librtlsdr (SDR Manager), pmtiles (offline maps), and the
#      decoders you choose, built from scripts/install/decoders/pins.env;
#   4. on Linux: the `sentinel` account (in plugdev), its folders, a udev rule
#      for RTL-SDR dongles, the DVB driver blacklist, unlimited USB buffers
#      (usbfs_memory_mb=0), and with --hotspot a polkit rule so SDR Manager may
#      drive NetworkManager;
#   5. /usr/local/bin/sentinel, which runs this checkout's `sentinel` command;
#   6. `sentinel install`: the systemd units (Linux) or LaunchAgents (macOS),
#      started now and at every boot or login.
#
# Supported: Debian, Ubuntu and Raspberry Pi OS (64-bit) on x86_64 or arm64,
# and macOS on Apple Silicon with Homebrew.
#
# Usage: ./install.sh [options]
#   --decoders LIST   decoders to build, comma-separated: aprs, ais, adsb,
#                     voice, all (every one but voice) or none. Without it you
#                     are asked on a terminal, and none are built otherwise.
#                     voice compiles mbelib (patent-encumbered, "for
#                     educational purposes only"); `all` never includes it.
#   --hotspot         let SDR Manager run a Wi-Fi hotspot (Linux: a polkit rule
#                     for NetworkManager)
#   --user NAME       the Linux account Sentinel runs as (default: sentinel)
#   --no-system       skip step 4 (you manage the account, udev and modules)
#   --no-shim         skip step 5
#   --no-services     skip step 6: install the software only
#   --update          what `sentinel update` runs after pulling: rebuild what
#                     is already built when its pin moved, ask nothing, keep
#                     the hotspot rule if there is one
#   --yes             ask nothing; take the defaults
#   -h, --help        show this help
set -euo pipefail

checkout_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
decoder_scripts="$checkout_root/scripts/install/decoders"
# shellcheck source=scripts/install/decoders/common.sh
. "$decoder_scripts/common.sh"

# Always the checkout's own .native/: the services look there (ServiceLayout.native_binaries),
# whatever SENTINEL_NATIVE_PREFIX says.
native_directory="$checkout_root/.native"
uv_directory="$native_directory/uv"
uv_executable="$uv_directory/uv"
python_directory="$native_directory/python"
backend_directory="$checkout_root/backend"
sentinel_executable="$backend_directory/.venv/bin/sentinel"
shim_path=/usr/local/bin/sentinel
python_version=3.12

linux_service_user=sentinel
linux_data_directory=/var/lib/sentinel
linux_config_directory=/etc/sentinel
udev_rules_file=/etc/udev/rules.d/60-sentinel-rtl-sdr.rules
blacklist_file=/etc/modprobe.d/sentinel-rtl-sdr-blacklist.conf
usbfs_tmpfiles_file=/etc/tmpfiles.d/sentinel-usbfs.conf
usbfs_parameter=/sys/module/usbcore/parameters/usbfs_memory_mb
polkit_rules_file=/etc/polkit-1/rules.d/50-sentinel-networkmanager.rules
polkit_pkla_file=/etc/polkit-1/localauthority/50-local.d/sentinel-networkmanager.pkla

chosen_decoders=()
decoders_given=0
hotspot=0
update_mode=0
assume_yes=0
system_setup=1
write_shim=1
install_services=1
failed_builds=()

show_help() {
    awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
}

# Ask a yes/no question; the default is the answer with no terminal, with --yes, or in --update.
ask() {
    local question="$1" default="$2" reply
    if ((assume_yes || update_mode)) || [[ ! -t 0 ]]; then
        [[ "$default" == yes ]]
        return
    fi
    if [[ "$default" == yes ]]; then
        read -r -p "$question [Y/n] " reply
        [[ ! "$reply" =~ ^[Nn] ]]
    else
        read -r -p "$question [y/N] " reply
        [[ "$reply" =~ ^[Yy] ]]
    fi
}

is_chosen() {
    local wanted="$1" decoder
    for decoder in "${chosen_decoders[@]}"; do
        [[ "$decoder" == "$wanted" ]] && return 0
    done
    return 1
}

choose_decoders_from_list() {
    local entry decoder
    IFS=',' read -r -a requested <<<"$1"
    for entry in "${requested[@]}"; do
        case "$entry" in
            aprs | ais | adsb | voice) is_chosen "$entry" || chosen_decoders+=("$entry") ;;
            all) for decoder in aprs ais adsb; do is_chosen "$decoder" || chosen_decoders+=("$decoder"); done ;;
            none | "") ;;
            *) fail_build "unknown decoder '$entry' in --decoders (choose from: aprs, ais, adsb, voice, all, none)" ;;
        esac
    done
}

parse_options() {
    while (($# > 0)); do
        case "$1" in
            --decoders)
                (($# >= 2)) || fail_build "--decoders needs a list (e.g. aprs,adsb)"
                decoders_given=1
                choose_decoders_from_list "$2"
                shift 2
                ;;
            --decoders=*)
                decoders_given=1
                choose_decoders_from_list "${1#--decoders=}"
                shift
                ;;
            --hotspot) hotspot=1 && shift ;;
            --user)
                (($# >= 2)) || fail_build "--user needs an account name"
                linux_service_user="$2"
                shift 2
                ;;
            --user=*) linux_service_user="${1#--user=}" && shift ;;
            --no-system) system_setup=0 && shift ;;
            --no-shim) write_shim=0 && shift ;;
            --no-services) install_services=0 && shift ;;
            --update) update_mode=1 && shift ;;
            --yes | -y) assume_yes=1 && shift ;;
            -h | --help) show_help && exit 0 ;;
            *) fail_build "unknown option: $1 (try --help)" ;;
        esac
    done
    # The same rule as ServiceLayout: a plain account name, nothing systemd could misread.
    [[ "$linux_service_user" =~ ^[a-z_][a-z0-9_-]{0,31}$ ]] \
        || fail_build "--user '$linux_service_user' is not a plain account name"
}

file_owner_id() {
    if [[ "$platform_os" == linux ]]; then
        stat -c %u "$1"
    else
        stat -f %u "$1"
    fi
}

# Run as the checkout's owner, so .venv/ and .native/ stay theirs and the next update (as them) can replace them.
check_invoking_user() {
    local owner_id
    owner_id="$(file_owner_id "$checkout_root")"
    if [[ "$platform_os" == darwin ]] && ((EUID == 0)); then
        fail_build "run it as yourself, not with sudo: on macOS Sentinel runs as the user who installs it"
    fi
    if ((EUID == 0 && owner_id != 0)); then
        fail_build "run it as the checkout's owner (uid $owner_id), not with sudo: it asks for sudo when it needs it"
    fi
    if [[ "$checkout_root" == *"'"* || "$checkout_root" == *$'\n'* ]]; then
        fail_build "the checkout's path has a quote or a newline in it; move it (e.g. to /opt/sentinel)"
    fi
}

check_linux_tools() {
    command -v apt-get >/dev/null 2>&1 \
        || fail_build "this Linux has no apt-get; native Sentinel supports Debian, Ubuntu and Raspberry Pi OS"
    if ((install_services)) && [[ ! -d /run/systemd/system ]]; then
        fail_build "systemd is not running here, so the services can't be installed; rerun with --no-services"
    fi
}

# --- 1. uv and Python -------------------------------------------------------

install_uv() {
    local target expected_digest archive
    case "$platform_os-$platform_arch" in
        linux-x86_64) target=x86_64-unknown-linux-gnu expected_digest="$UV_LINUX_X86_64_SHA256" ;;
        linux-arm64) target=aarch64-unknown-linux-gnu expected_digest="$UV_LINUX_ARM64_SHA256" ;;
        darwin-arm64) target=aarch64-apple-darwin expected_digest="$UV_DARWIN_ARM64_SHA256" ;;
    esac
    if [[ -x "$uv_executable" && "$("$uv_executable" --version 2>/dev/null)" == "uv $UV_VERSION"* ]]; then
        report_step "uv $UV_VERSION is already in $uv_directory"
        return
    fi
    report_step "downloading uv $UV_VERSION"
    make_scratch_directory
    archive="$scratch_directory/uv-$target.tar.gz"
    download_file "https://github.com/astral-sh/uv/releases/download/$UV_VERSION/uv-$target.tar.gz" "$archive"
    verify_sha256 "$archive" "$expected_digest"
    tar -xzf "$archive" -C "$scratch_directory"
    mkdir -p "$uv_directory"
    install -m 0755 "$scratch_directory/uv-$target/uv" "$scratch_directory/uv-$target/uvx" "$uv_directory/"
}

# Python and the venv are what every service runs, so they live in the checkout: uv's default
# (~/.local/share/uv/python) is inside the installing user's home, which the `sentinel` account
# often can't enter (Ubuntu and Raspberry Pi OS make homes 0700 or 0750).
sync_backend() {
    export UV_PYTHON_INSTALL_DIR="$python_directory"
    export UV_PYTHON_PREFERENCE=only-managed
    # The venv must be backend/.venv, where the units run it from.
    unset UV_PROJECT_ENVIRONMENT VIRTUAL_ENV
    report_step "installing Python $python_version into $python_directory"
    "$uv_executable" python install "$python_version"
    report_step "installing the backend's packages into $backend_directory/.venv"
    "$uv_executable" sync --project "$backend_directory" --python "$python_version" \
        --frozen --no-dev --group decoders
    [[ -x "$sentinel_executable" ]] || fail_build "uv sync finished but $sentinel_executable is missing"
}

# --- 2. decoders ------------------------------------------------------------

choose_decoders() {
    if ((update_mode)); then
        # Rebuild what is built: each script skips its build when the pin it recorded is unchanged.
        [[ -f "$(installed_pin_file direwolf)" ]] && chosen_decoders+=(aprs)
        [[ -f "$(installed_pin_file readsb)" ]] && chosen_decoders+=(adsb)
        [[ -f "$(installed_pin_file dsd-fme)" ]] && chosen_decoders+=(voice)
        # Keep the hotspot rule an earlier install wrote, rewritten for this version.
        [[ -f "$polkit_rules_file" || -f "$polkit_pkla_file" ]] && hotspot=1
        return 0
    fi
    ((decoders_given)) && return
    if ((assume_yes)) || [[ ! -t 0 ]]; then
        return
    fi
    echo "Decoders turn a dongle's signal into data. Build them now (they can be added later with ./install.sh --decoders …):"
    ask "  APRS (Land: amateur radio positions, with Direwolf)?" no && chosen_decoders+=(aprs)
    ask "  AIS (Sea: ships off grid, with Direwolf)?" no && chosen_decoders+=(ais)
    ask "  ADS-B (Air: aircraft, with readsb)?" no && chosen_decoders+=(adsb)
    echo "  Voice (DMR, P25, NXDN with dsd-fme) compiles mbelib, whose AMBE/IMBE vocoders are patent-encumbered"
    echo "  and \"for educational purposes only\" upstream. Building it is your decision."
    ask "  Build the voice decoder?" no && chosen_decoders+=(voice)
    return 0
}

# A required build stops the install; a decoder that fails is reported at the end, so the rest still installs.
run_build() {
    local required="$1" script="$2"
    if "$decoder_scripts/$script" --prefix "$native_directory"; then
        return 0
    fi
    ((required)) && fail_build "$script failed; fix the error above and run ./install.sh again"
    failed_builds+=("$script")
}

build_decoders() {
    run_build 1 build-librtlsdr.sh
    run_build 1 fetch-pmtiles.sh
    if is_chosen aprs || is_chosen ais; then
        run_build 0 build-direwolf.sh
    fi
    if is_chosen adsb; then
        run_build 0 build-readsb.sh
        # The ADS-B decoder pipes readsb's output through socat (decoder/adsb/entrypoint.py).
        install_build_prerequisites socat -- socat || failed_builds+=("socat")
    fi
    if is_chosen voice; then
        run_build 0 build-dsd-fme.sh
    fi
}

# --- 3. the Linux system ----------------------------------------------------

# Write a root-owned file only when its text changed; returns 0 when it was written.
write_system_file() {
    local path="$1" mode="$2" text="$3"
    if [[ -f "$path" && "$(cat "$path")" == "$text" ]]; then
        return 1
    fi
    run_as_root mkdir -p "$(dirname "$path")"
    printf '%s\n' "$text" | run_as_root tee "$path" >/dev/null
    run_as_root chmod "$mode" "$path"
    report_step "wrote $path"
}

create_service_account() {
    if ! getent group plugdev >/dev/null; then
        run_as_root groupadd --system plugdev
    fi
    if ! id "$linux_service_user" >/dev/null 2>&1; then
        report_step "creating the system account '$linux_service_user'"
        run_as_root useradd --system --user-group --no-create-home \
            --home-dir "$linux_data_directory" --shell /usr/sbin/nologin \
            --comment "Sentinel" "$linux_service_user"
    fi
    # plugdev: the udev rule below hands the dongles to that group.
    if ! id -nG "$linux_service_user" | tr ' ' '\n' | grep -qx plugdev; then
        run_as_root usermod -aG plugdev "$linux_service_user"
    fi
}

# The same owners and modes `sentinel install` gives them (service_control/installation.py).
create_folders() {
    run_as_root install -d -m 0755 -o root -g root "$linux_config_directory"
    run_as_root install -d -m 0700 -o "$linux_service_user" -g "$linux_service_user" "$linux_data_directory"
}

# The RTL2832U dongles librtlsdr knows (its rtl-sdr.rules, as vendor:product), handed to plugdev.
rtl_sdr_device_ids=(
    0bda:2832 0bda:2838 0413:6680 0413:6f0f 0458:707f 0ccd:00a9 0ccd:00b3 0ccd:00b4
    0ccd:00b5 0ccd:00b7 0ccd:00b8 0ccd:00b9 0ccd:00c0 0ccd:00c6 0ccd:00d3 0ccd:00d7
    0ccd:00e0 1554:5020 15f4:0131 15f4:0133 185b:0620 185b:0650 185b:0680 1b80:d393
    1b80:d394 1b80:d395 1b80:d397 1b80:d398 1b80:d39d 1b80:d3a4 1b80:d3a8 1b80:d3af
    1b80:d3b0 1d19:1101 1d19:1102 1d19:1103 1d19:1104 1f4d:a803 1f4d:b803 1f4d:c803
    1f4d:d286 1f4d:d803
)

udev_rules_text() {
    local device_id
    echo "# Written by Sentinel's install.sh: RTL-SDR dongles belong to plugdev, which Sentinel's account is in."
    for device_id in "${rtl_sdr_device_ids[@]}"; do
        printf 'SUBSYSTEMS=="usb", ATTRS{idVendor}=="%s", ATTRS{idProduct}=="%s", ENV{ID_SOFTWARE_RADIO}="1", MODE="0660", GROUP="plugdev"\n' \
            "${device_id%%:*}" "${device_id##*:}"
    done
}

install_udev_rule() {
    if write_system_file "$udev_rules_file" 0644 "$(udev_rules_text)"; then
        run_as_root udevadm control --reload-rules || true
        run_as_root udevadm trigger --subsystem-match=usb || true
    fi
}

# Linux binds the DVB-T TV driver to these dongles, and then rtl_tcp can't open them.
blacklisted_modules=(dvb_usb_rtl28xxu rtl2832_sdr rtl2832 rtl2830)

blacklist_dvb_drivers() {
    local module text
    text="# Written by Sentinel's install.sh: keep the DVB-T TV driver off RTL-SDR dongles."
    for module in "${blacklisted_modules[@]}"; do
        text+=$'\n'"blacklist $module"
    done
    write_system_file "$blacklist_file" 0644 "$text" || true
    for module in "${blacklisted_modules[@]}"; do
        if [[ -d "/sys/module/$module" ]]; then
            run_as_root modprobe -r "$module" 2>/dev/null \
                || echo "install.sh: $module is in use; it stays loaded until the next reboot" >&2
        fi
    done
}

# Without this the kernel caps USB buffers at 16 MB, and a second dongle (or a wide span) drops samples.
# usbcore is usually built into the kernel, so a modprobe option wouldn't apply: tmpfiles sets it at boot.
unlimit_usb_buffers() {
    write_system_file "$usbfs_tmpfiles_file" 0644 \
        "# Written by Sentinel's install.sh: no cap on USB buffers, so several RTL-SDR dongles stream at once.
w $usbfs_parameter - - - - 0" || true
    if [[ -f "$usbfs_parameter" && "$(cat "$usbfs_parameter")" != 0 ]]; then
        echo 0 | run_as_root tee "$usbfs_parameter" >/dev/null || true
    fi
}

# polkit 0.106 and later read JavaScript rules; older ones (Debian 11) read .pkla files.
polkit_reads_rules() {
    local version
    version="$(pkaction --version 2>/dev/null | awk '{ print $NF }')"
    [[ -z "$version" ]] && return 0
    [[ "$version" != 0.* ]] || [[ "${version#0.}" -ge 106 ]] 2>/dev/null
}

allow_hotspot() {
    if ! command -v nmcli >/dev/null 2>&1; then
        echo "install.sh: warning: NetworkManager (nmcli) isn't installed, so the hotspot can't work yet" >&2
    fi
    if polkit_reads_rules; then
        write_system_file "$polkit_rules_file" 0644 "// Written by Sentinel's install.sh: lets Sentinel's account drive NetworkManager,
// so SDR Manager can start and stop its Wi-Fi hotspot.
polkit.addRule(function (action, subject) {
    if (action.id.indexOf(\"org.freedesktop.NetworkManager.\") === 0 && subject.user === \"$linux_service_user\") {
        return polkit.Result.YES;
    }
});" || true
    else
        write_system_file "$polkit_pkla_file" 0644 "# Written by Sentinel's install.sh: lets Sentinel's account drive NetworkManager (SDR Manager's hotspot).
[Sentinel SDR Manager hotspot]
Identity=unix-user:$linux_service_user
Action=org.freedesktop.NetworkManager.*
ResultAny=yes
ResultInactive=yes
ResultActive=yes" || true
    fi
}

# Each folder from the path up that other accounts can't enter.
closed_folders() {
    local folder="$1"
    while [[ "$folder" != / ]]; do
        if [[ "$(stat -c %A "$folder")" != *x ]]; then
            echo "$folder"
        fi
        folder="$(dirname "$folder")"
    done
}

# The services run this checkout's code with its Python, as the service account.
check_service_account_reaches_checkout() {
    local interpreter closed
    interpreter="$(readlink -f "$backend_directory/.venv/bin/python")"
    if run_as_root runuser -u "$linux_service_user" -- test -r "$backend_directory/pyproject.toml" \
        && run_as_root runuser -u "$linux_service_user" -- test -x "$interpreter"; then
        return
    fi
    closed="$(closed_folders "$checkout_root" | tail -n 1)"
    fail_build "the '$linux_service_user' account can't read $checkout_root${closed:+ ($closed is closed to other users)}.
Move the checkout somewhere it can (e.g. sudo mv $checkout_root /opt/sentinel), or run: sudo chmod o+x ${closed:-<that folder>}"
}

set_up_linux() {
    create_service_account
    create_folders
    install_udev_rule
    blacklist_dvb_drivers
    unlimit_usb_buffers
    if ((hotspot)); then
        allow_hotspot
    fi
    check_service_account_reaches_checkout
}

# --- 4. the sentinel command and the services -------------------------------

install_shim() {
    write_system_file "$shim_path" 0755 "#!/bin/sh
# Written by Sentinel's install.sh: the sentinel command of the checkout in $checkout_root.
exec '$sentinel_executable' \"\$@\"" || true
}

install_service_units() {
    if [[ "$platform_os" == linux ]]; then
        report_step "installing the services (sentinel install --user $linux_service_user)"
        run_as_root "$sentinel_executable" install --user "$linux_service_user"
    else
        report_step "installing the services (sentinel install)"
        "$sentinel_executable" install
    fi
}

print_summary() {
    local decoder command_name=sentinel
    ((write_shim)) || command_name="$sentinel_executable"
    echo
    if ((${#failed_builds[@]} > 0)); then
        echo "Not built: ${failed_builds[*]}. Their decoders can't run until it is; see the errors above."
    fi
    if ((update_mode)); then
        echo "Sentinel is up to date."
        return
    fi
    echo "Sentinel is installed."
    for decoder in "${chosen_decoders[@]}"; do
        if [[ "$platform_os" == linux ]]; then
            echo "  Run it with the rest:   sudo $command_name decoders enable $decoder"
        else
            echo "  Run it with the rest:   $command_name decoders enable $decoder"
        fi
    done
    if ((hotspot)); then
        echo "  For the hotspot, add SDR_MANAGER_LOCAL_HOTSPOT_CONTROL_ENABLED=true to sentinel.env ($command_name config edit)."
    fi
    echo "  Check every part:       $command_name doctor"
    echo "  Later updates:          $command_name update"
}

main() {
    parse_options "$@"
    detect_platform
    check_invoking_user
    [[ "$platform_os" == linux ]] && check_linux_tools
    if ((update_mode)) && ((decoders_given)); then
        fail_build "--update rebuilds what is built already; add decoders with ./install.sh --decoders …"
    fi
    choose_decoders
    if [[ "$platform_os" == linux ]] && ((!update_mode && !hotspot)); then
        ask "Let SDR Manager run a Wi-Fi hotspot (needs NetworkManager)?" no && hotspot=1
    fi

    install_uv
    sync_backend
    build_decoders
    if [[ "$platform_os" == linux ]] && ((system_setup)); then
        set_up_linux
    fi
    ((write_shim)) && install_shim
    ((install_services)) && install_service_units
    print_summary
}

main "$@"
