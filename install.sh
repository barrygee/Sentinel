#!/usr/bin/env bash
# Install Sentinel on this machine from this checkout, without Docker (ADR 0009).
#
# Run it as your own user from the checkout; it asks for sudo only for the
# steps that need root. It does, in order:
#
#   1. checks the machine: Linux (x86_64 or arm64) or macOS on Apple Silicon;
#   2. puts uv (pinned in scripts/install/decoders/pins.env) in .native/uv, and
#      a Python 3.12 in .native/python, both inside the checkout, so nothing
#      the services run lives in a home folder other accounts can't enter;
#   3. syncs the backend venv: uv sync --frozen --no-dev --group decoders;
#   4. builds the decoders' programs into .native (scripts/install/decoders/);
#   5. on Linux: the `sentinel` user, the plugdev group, librtlsdr's udev rule,
#      the DVB driver blacklist, unlimited usbfs memory and, if asked, a polkit
#      rule (each step needs sudo);
#   6. writes /usr/local/bin/sentinel, a shim that runs this checkout's command;
#   7. runs `sentinel install`, which writes the folders, sentinel.env, the
#      credentials and the service units, and starts everything.
#
# Running it again is safe: anything already at its pinned version is skipped.
# `sentinel update` pulls the checkout and runs it again with the options it
# was last given (saved in .native/install-options).
#
# Usage: ./install.sh [options]
#   --decoders LIST        decoder programs to build, comma-separated, from
#                          librtlsdr, direwolf, readsb, pmtiles, dsd-fme
#                          (default: librtlsdr,direwolf,readsb,pmtiles)
#   --with-dsd-fme         also build dsd-fme for the voice decoder. Opt-in:
#                          it compiles the patent-encumbered mbelib
#                          (see scripts/install/decoders/build-dsd-fme.sh)
#   --no-decoders          build no decoder program
#   --user NAME            Linux account the services run as (default sentinel)
#   --polkit[=GROUP]       Linux: let members of GROUP (default sentinel-admin,
#                          which you are added to) start, stop and restart the
#                          Sentinel units with systemctl, without sudo
#   --no-system            Linux: skip step 5 (you set up the user and USB)
#   --no-shim              skip step 6
#   --no-service           skip step 7 (run `sentinel install` yourself later)
#   --skip-prerequisites   install no apt or Homebrew packages
#   --force                rebuild every decoder program even if it is current
#   --reuse-options        use the options saved by the last run (what
#                          `sentinel update` passes); other options are refused
#   -h, --help             show this help
set -euo pipefail

checkout="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
decoder_scripts="$checkout/scripts/install/decoders"

# Shared with the decoder build scripts: platform detection, run_as_root,
# downloads checked by SHA-256 and apt/brew prerequisites. It also reads
# pins.env, which pins uv as well as the decoders.
# shellcheck source=scripts/install/decoders/common.sh
. "$decoder_scripts/common.sh"

# Every native path is fixed under the checkout: the service units look for
# the programs in <checkout>/.native/bin (ServiceLayout.native_binaries), so
# SENTINEL_NATIVE_PREFIX must not move them.
native_prefix="$checkout/.native"
uv_directory="$native_prefix/uv"
uv_program="$uv_directory/uv"
python_directory="$native_prefix/python"
saved_options_file="$native_prefix/install-options"
sentinel_program="$checkout/backend/.venv/bin/sentinel"
shim_path=/usr/local/bin/sentinel
# What every file this script writes says about itself; the shim's line also
# marks it as ours, so the script never overwrites another `sentinel` program.
generated_by="Written by Sentinel's install.sh"
shim_marker="# $generated_by"

all_decoder_programs=(librtlsdr direwolf readsb pmtiles dsd-fme)
decoder_programs=(librtlsdr direwolf readsb pmtiles)
service_user=sentinel
polkit_group=""
set_up_system=1
write_shim=1
install_service=1
saved_options=()

show_help() {
    awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
}

# A user or group name systemd and polkit can take as is (the same pattern as
# ServiceLayout's).
is_account_name() {
    [[ "$1" =~ ^[a-z_][a-z0-9_-]{0,31}$ ]]
}

# Replace decoder_programs with a comma-separated list, refusing unknown names.
choose_decoder_programs() {
    local requested_programs=() program_name known_name is_known
    IFS=, read -r -a requested_programs <<<"$1"
    decoder_programs=()
    for program_name in "${requested_programs[@]}"; do
        [[ -z "$program_name" ]] && continue
        is_known=0
        for known_name in "${all_decoder_programs[@]}"; do
            [[ "$program_name" == "$known_name" ]] && is_known=1
        done
        ((is_known)) || fail_build "unknown decoder program: $program_name (known: ${all_decoder_programs[*]})"
        decoder_programs+=("$program_name")
    done
}

# Read the options into the settings above. Every option except --force and
# --reuse-options is also kept in saved_options, for `sentinel update`.
parse_install_options() {
    while (($# > 0)); do
        case "$1" in
            --decoders)
                (($# >= 2)) || fail_build "--decoders needs a list"
                choose_decoder_programs "$2"
                saved_options+=("$1" "$2")
                shift 2
                ;;
            --decoders=*)
                choose_decoder_programs "${1#--decoders=}"
                saved_options+=("$1")
                shift
                ;;
            --with-dsd-fme)
                decoder_programs+=(dsd-fme)
                saved_options+=("$1")
                shift
                ;;
            --no-decoders)
                decoder_programs=()
                saved_options+=("$1")
                shift
                ;;
            --user)
                (($# >= 2)) || fail_build "--user needs a name"
                service_user="$2"
                saved_options+=("$1" "$2")
                shift 2
                ;;
            --user=*)
                service_user="${1#--user=}"
                saved_options+=("$1")
                shift
                ;;
            --polkit)
                polkit_group=sentinel-admin
                saved_options+=("$1")
                shift
                ;;
            --polkit=*)
                polkit_group="${1#--polkit=}"
                saved_options+=("$1")
                shift
                ;;
            --no-system)
                set_up_system=0
                saved_options+=("$1")
                shift
                ;;
            --no-shim)
                write_shim=0
                saved_options+=("$1")
                shift
                ;;
            --no-service)
                install_service=0
                saved_options+=("$1")
                shift
                ;;
            --skip-prerequisites)
                skip_prerequisites=1
                saved_options+=("$1")
                shift
                ;;
            --force)
                force_rebuild=1
                shift
                ;;
            --reuse-options)
                fail_build "--reuse-options must be the only option"
                ;;
            -h | --help)
                show_help
                exit 0
                ;;
            *)
                fail_build "unknown option: $1 (try --help)"
                ;;
        esac
    done
    is_account_name "$service_user" || fail_build "--user $service_user is not a plain account name"
    if [[ -n "$polkit_group" ]]; then
        is_account_name "$polkit_group" || fail_build "--polkit=$polkit_group is not a plain group name"
    fi
}

# The options the last run saved, one per line (so a value may hold spaces).
read_saved_options() {
    local saved_option
    [[ -f "$saved_options_file" ]] \
        || fail_build "no saved options in $saved_options_file: run ./install.sh with your options once"
    reused_options=()
    while IFS= read -r saved_option || [[ -n "$saved_option" ]]; do
        reused_options+=("$saved_option")
    done <"$saved_options_file"
}

save_options() {
    mkdir -p "$native_prefix"
    if ((${#saved_options[@]} == 0)); then
        : >"$saved_options_file"
    else
        printf '%s\n' "${saved_options[@]}" >"$saved_options_file"
    fi
}

# Root may run it only on a checkout root owns: otherwise uv, the venv and the
# builds would leave root-owned files in the user's checkout, and the next
# run (or `sentinel update`) as that user would fail on them.
refuse_root_on_a_user_checkout() {
    local checkout_owner
    ((EUID == 0)) || return 0
    checkout_owner="$(stat -c %u "$checkout" 2>/dev/null || stat -f %u "$checkout")"
    ((checkout_owner == 0)) \
        || fail_build "run ./install.sh as the checkout's owner, not with sudo: it asks for sudo when it needs it"
}

# The services run as another account on Linux, which must be able to enter
# every folder down to the checkout (its code, venv and Python are all inside).
# Debian 13 and newer Raspberry Pi OS make home folders 0700 by default.
check_checkout_is_reachable() {
    local folder="$checkout"
    [[ "$platform_os" == linux ]] || return 0
    while [[ "$folder" != / ]]; do
        if [[ ! "$(stat -c %A "$folder")" =~ x$ ]]; then
            fail_build "the $service_user account can't reach $checkout: $folder is closed to other users.
Run: sudo chmod o+x $folder   (lets others pass through it, not list it)
or move the checkout somewhere like /opt/sentinel, then run ./install.sh again."
        fi
        folder="$(dirname "$folder")"
    done
}

# uv at the pinned version in .native/uv, from GitHub's release, checked by
# SHA-256.
install_uv() {
    local release_asset expected_digest
    if [[ -x "$uv_program" && "$("$uv_program" --version 2>/dev/null)" == "uv $UV_VERSION"* ]]; then
        report_step "uv $UV_VERSION is already in $uv_directory"
        return 0
    fi
    case "$platform_os-$platform_arch" in
        linux-x86_64)
            release_asset=uv-x86_64-unknown-linux-gnu.tar.gz
            expected_digest="$UV_LINUX_X86_64_SHA256"
            ;;
        linux-arm64)
            release_asset=uv-aarch64-unknown-linux-gnu.tar.gz
            expected_digest="$UV_LINUX_ARM64_SHA256"
            ;;
        darwin-arm64)
            release_asset=uv-aarch64-apple-darwin.tar.gz
            expected_digest="$UV_DARWIN_ARM64_SHA256"
            ;;
    esac
    install_build_prerequisites ca-certificates curl --
    report_step "fetching uv $UV_VERSION"
    download_file "https://github.com/astral-sh/uv/releases/download/$UV_VERSION/$release_asset" \
        "$scratch_directory/$release_asset"
    verify_sha256 "$scratch_directory/$release_asset" "$expected_digest"
    mkdir -p "$uv_directory"
    # The tarball holds one folder, uv-<target>/, with uv and uvx in it.
    tar -xzf "$scratch_directory/$release_asset" -C "$uv_directory" --strip-components=1
}

# Python 3.12 in .native/python and the backend venv built on it.
sync_backend() {
    local python_version python_program
    python_version="$(tr -d '[:space:]' <"$checkout/backend/.python-version")"
    # uv keeps its Pythons in the user's home by default (~/.local/share/uv),
    # which the sentinel account can't enter when the home folder is 0700: the
    # units then fail with 203/EXEC. Inside the checkout it is reachable
    # whenever the checkout is.
    export UV_PYTHON_INSTALL_DIR="$python_directory"
    report_step "installing Python $python_version in $python_directory"
    # --no-bin: no python3.12 link in ~/.local/bin; nothing outside the
    # checkout runs it.
    "$uv_program" python install --managed-python --no-bin "$python_version"
    python_program="$("$uv_program" python find --managed-python "$python_version")"
    case "$python_program" in
        "$python_directory"/*) ;;
        *) fail_build "uv found Python at $python_program, outside $python_directory" ;;
    esac
    # Naming the interpreter makes uv rebuild a venv made on any other Python
    # (a developer's venv on ~/.local/share/uv's, say).
    report_step "syncing the backend (uv sync --frozen --no-dev --group decoders)"
    "$uv_program" sync --project "$checkout/backend" --frozen --no-dev --group decoders \
        --python "$python_program"
    [[ -x "$sentinel_program" ]] || fail_build "uv sync did not create $sentinel_program"
}

build_decoder_programs() {
    local program_name build_script build_options=(--prefix "$native_prefix")
    ((force_rebuild)) && build_options+=(--force)
    ((skip_prerequisites)) && build_options+=(--skip-prerequisites)
    for program_name in "${decoder_programs[@]}"; do
        case "$program_name" in
            pmtiles) build_script="$decoder_scripts/fetch-pmtiles.sh" ;;
            *) build_script="$decoder_scripts/build-$program_name.sh" ;;
        esac
        "$build_script" "${build_options[@]}"
    done
}

# Write a root-owned file from standard input, mode 0644, in one step.
install_system_file() {
    local destination="$1" staged_file
    staged_file="$scratch_directory/$(basename "$destination")"
    cat >"$staged_file"
    run_as_root install -D -m 0644 "$staged_file" "$destination"
    report_step "wrote $destination"
}

create_service_account() {
    if ! getent group plugdev >/dev/null; then
        run_as_root groupadd --system plugdev
    fi
    if ! id -u "$service_user" >/dev/null 2>&1; then
        report_step "creating the system user $service_user"
        # No home of its own and no login: `sentinel install` makes the data
        # folder, /var/lib/sentinel, and gives it to this account.
        run_as_root useradd --system --user-group --home-dir /var/lib/sentinel --no-create-home \
            --shell /usr/sbin/nologin "$service_user"
    fi
    # SDR Manager's unit runs with SupplementaryGroups=plugdev, the group the
    # udev rule gives the dongles to.
    run_as_root usermod --append --groups plugdev "$service_user"
}

install_udev_rule() {
    local rules_file="$native_prefix/share/sentinel/udev/rtl-sdr.rules"
    if [[ ! -f "$rules_file" ]]; then
        echo "warning: $rules_file is missing (librtlsdr was not built), so no udev rule was installed;" \
            "SDR Manager can't open the dongles until one gives the plugdev group access" >&2
        return 0
    fi
    install_system_file /etc/udev/rules.d/60-sentinel-rtl-sdr.rules <"$rules_file"
    # Best effort: a container or chroot has no udevd to tell.
    if command -v udevadm >/dev/null 2>&1; then
        run_as_root udevadm control --reload-rules || true
        run_as_root udevadm trigger --subsystem-match=usb --action=add || true
    fi
}

# Stop Linux claiming the dongle as a DVB-T TV tuner, so rtl_tcp can open it.
# librtlsdr is also built to detach the driver at runtime, as a fallback.
install_dvb_blacklist() {
    local module_name dvb_modules=(dvb_usb_rtl28xxu rtl2832_sdr rtl2832 rtl2830)
    {
        echo "# $generated_by: the DVB-T drivers that would claim an RTL-SDR dongle."
        for module_name in "${dvb_modules[@]}"; do
            echo "blacklist $module_name"
        done
    } | install_system_file /etc/modprobe.d/sentinel-rtl-sdr-blacklist.conf
    for module_name in "${dvb_modules[@]}"; do
        if [[ -d "/sys/module/$module_name" ]]; then
            run_as_root modprobe --remove "$module_name" 2>/dev/null \
                || echo "warning: $module_name is in use; unplug and replug the dongle, or reboot" >&2
        fi
    done
}

# The kernel's default 16 MB of USB buffer memory is too little for more than
# one dongle at full sample rate; 0 lifts the limit. usbcore is built into most
# kernels (so modprobe.d options don't reach it), hence tmpfiles.d, which
# writes the parameter at every boot.
install_usbfs_setting() {
    local tmpfiles_file=/etc/tmpfiles.d/sentinel-usbfs.conf
    {
        echo "# $generated_by: no limit on USB buffer memory, for several RTL-SDR dongles."
        echo "w /sys/module/usbcore/parameters/usbfs_memory_mb - - - - 0"
    } | install_system_file "$tmpfiles_file"
    # Best effort now (a container can't write /sys); the boot applies it anyway.
    if command -v systemd-tmpfiles >/dev/null 2>&1; then
        run_as_root systemd-tmpfiles --create "$tmpfiles_file" || true
    fi
}

# Optional: let a group start, stop and restart the Sentinel units with
# systemctl, without sudo. Nothing else: installing, uninstalling and every
# `sentinel` command that changes the services still need sudo.
install_polkit_rule() {
    local invoking_user="${SUDO_USER:-$(id -un)}"
    [[ -n "$polkit_group" ]] || return 0
    if [[ ! -d /etc/polkit-1 ]]; then
        echo "warning: polkit is not installed (no /etc/polkit-1), so --polkit did nothing" >&2
        return 0
    fi
    if ! getent group "$polkit_group" >/dev/null; then
        run_as_root groupadd --system "$polkit_group"
    fi
    if [[ "$invoking_user" != root ]]; then
        run_as_root usermod --append --groups "$polkit_group" "$invoking_user"
        report_step "added $invoking_user to $polkit_group (it takes effect at the next login)"
    fi
    install_system_file /etc/polkit-1/rules.d/50-sentinel.rules <<EOF
// $generated_by: members of $polkit_group may start, stop and restart Sentinel's units.
polkit.addRule(function (action, subject) {
    if (action.id !== "org.freedesktop.systemd1.manage-units" || !subject.isInGroup("$polkit_group")) {
        return polkit.Result.NOT_HANDLED;
    }
    var unit = action.lookup("unit") || "";
    var verb = action.lookup("verb") || "";
    var isSentinelUnit = unit === "sentinel.target" || /^sentinel-[a-z0-9@.-]+\\.service$/.test(unit);
    if (isSentinelUnit && ["start", "stop", "restart"].indexOf(verb) >= 0) {
        return polkit.Result.YES;
    }
    return polkit.Result.NOT_HANDLED;
});
EOF
}

set_up_linux_system() {
    report_step "setting up the system (sudo)"
    create_service_account
    install_udev_rule
    install_dvb_blacklist
    install_usbfs_setting
    install_polkit_rule
}

# /usr/local/bin/sentinel runs this checkout's command, so `sentinel` works
# from any folder and under sudo (whose PATH leaves out the venv).
install_shim() {
    local shim_file="$scratch_directory/sentinel-shim" quoted_program
    if [[ -e "$shim_path" ]] && ! grep -qF "$shim_marker" "$shim_path"; then
        fail_build "$shim_path exists and is not Sentinel's shim; move it away, or pass --no-shim"
    fi
    printf -v quoted_program '%q' "$sentinel_program"
    cat >"$shim_file" <<EOF
#!/bin/sh
$shim_marker: runs the sentinel command of the checkout below.
exec $quoted_program "\$@"
EOF
    run_as_root install -d -m 0755 "$(dirname "$shim_path")"
    run_as_root install -m 0755 "$shim_file" "$shim_path"
    report_step "wrote $shim_path"
}

# `sentinel install` writes the units and (re)starts everything, so on an
# update this is also the restart that loads the new code.
install_services() {
    report_step "installing the services (sentinel install)"
    if [[ "$platform_os" == linux ]]; then
        run_as_root "$sentinel_program" install --user "$service_user"
    else
        "$sentinel_program" install
    fi
}

main() {
    if (($# == 1)) && [[ "$1" == --reuse-options ]]; then
        read_saved_options
        parse_install_options ${reused_options[@]+"${reused_options[@]}"}
    else
        parse_install_options "$@"
    fi
    detect_platform
    refuse_root_on_a_user_checkout
    ((install_service)) && check_checkout_is_reachable
    make_scratch_directory
    save_options

    install_uv
    sync_backend
    build_decoder_programs
    if [[ "$platform_os" == linux ]] && ((set_up_system)); then
        set_up_linux_system
    fi
    ((write_shim)) && install_shim
    if ((install_service)); then
        install_services
        echo
        echo "Sentinel is installed. Check every part with: sentinel doctor"
    else
        echo
        if [[ "$platform_os" == linux ]]; then
            echo "Sentinel's programs are ready. Install the services with: sudo sentinel install"
        else
            echo "Sentinel's programs are ready. Install the services with: sentinel install"
        fi
    fi
    echo "Decoders are off until you enable one, e.g.: sentinel decoders enable adsb"
}

main "$@"
