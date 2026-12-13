#!/usr/bin/env bash
# Drive a native Sentinel install (ADR 0009) for the native-smoke CI jobs. It
# installs Sentinel onto this machine for real: under systemd on Linux (from a
# copy of this checkout in /opt/sentinel), under launchd on macOS. Only for a
# throwaway machine such as a CI runner, so it refuses to run unless
# NATIVE_SMOKE_TARGET=host. Each step is a subcommand, so CI can run them as
# separate steps:
#
#   scripts/ci/native-smoke.sh up           check this machine can take the install
#   scripts/ci/native-smoke.sh install      run ./install.sh
#   scripts/ci/native-smoke.sh configure    apply the leg's settings to sentinel.env, restart
#   scripts/ci/native-smoke.sh wait         until the app and the leg's sections answer
#   scripts/ci/native-smoke.sh check        no root processes, the listeners' path rules, the decoders run
#   scripts/ci/native-smoke.sh logs         sentinel status and every process's log
#   scripts/ci/native-smoke.sh down         sentinel uninstall
#
# Settings:
#   NATIVE_SMOKE_TARGET          must be host: the confirmation that this
#                                machine may be installed onto
#   NATIVE_SMOKE_DECODERS        install.sh --decoders list (default none)
#   NATIVE_SMOKE_COMPONENTS      SENTINEL_COMPONENTS for the main app (default: all)
#   NATIVE_SMOKE_MODE            SENTINEL_MODE (default full)
#   SENTINEL_E2E_SECTIONS        the leg's deployment, as the e2e specs read it;
#                                sdr-manager-local:absent switches SDR Manager
#                                off, and :service runs it with simulated dongles
set -euo pipefail

checkout="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
platform="$(uname -s)"
# Where the checkout is copied on Linux: outside any home folder, so the
# sentinel account can reach it, as docs/native-install.md advises.
machine_checkout=/opt/sentinel
web_url=http://localhost:8080
service_listener_url=http://127.0.0.1:8081
browser_header='Sec-Fetch-Site: same-origin'
# macOS: every process is a LaunchAgent in the user's GUI session.
launchd_domain="gui/$(id -u)"
launch_agents_directory="$HOME/Library/LaunchAgents"
sdr_manager_local_label=uk.sentinel.sdr-manager-local
# Where a leg without SDR Manager parks its LaunchAgent: `sentinel restart`
# loads every uk.sentinel.*.plist, so unloading alone wouldn't keep it off.
parked_plist_suffix=.plist.native-smoke-off

if [[ "${NATIVE_SMOKE_TARGET:-}" != host ]]; then
    echo "::error::this installs Sentinel onto this machine; set NATIVE_SMOKE_TARGET=host to confirm" >&2
    exit 2
fi

case "$platform" in
    Linux) sentinel_command=sentinel ;;
    Darwin) sentinel_command="$checkout/backend/.venv/bin/sentinel" ;;
    *)
        echo "::error::native-smoke runs on Linux or macOS, not $platform" >&2
        exit 2
        ;;
esac

fail() {
    echo "::error::$*" >&2
    exit 1
}

is_mac() {
    [[ "$platform" == Darwin ]]
}

# Run a command with the rights Sentinel's administration needs: root on Linux
# (the units, /etc/sentinel), the installing user on macOS.
in_machine() {
    if is_mac; then
        "$@"
    else
        sudo "$@"
    fi
}

start_machine() {
    if is_mac; then
        echo "installing on this Mac: $(sw_vers -productName) $(sw_vers -productVersion), $(uname -m)"
        return 0
    fi
    # systemd is PID 1 (a runner that has just booted may still report
    # `starting`, which is fine: install.sh only needs to manage units).
    [[ -d /run/systemd/system ]] || fail "systemd isn't running this machine"
    sudo --non-interactive true || fail "install.sh needs sudo without a password"
    echo "installing on this machine: $(sed -n 's/^PRETTY_NAME=//p' /etc/os-release), $(uname -m)"
}

# The files git would commit (tracked and new, not ignored), so no
# node_modules, venv or build output of this checkout's goes in.
copy_checkout() {
    sudo install -d -o "$(id -un)" -g "$(id -gn)" "$machine_checkout"
    (cd "$checkout" && git ls-files -z --cached --others --exclude-standard \
        | while IFS= read -r -d '' tracked_file; do
            # A file deleted in the working tree is still listed until committed.
            [[ -e "$tracked_file" ]] && printf '%s\0' "$tracked_file"
        done \
        | COPYFILE_DISABLE=1 tar --create --null --files-from - --file -) \
        | tar --extract --file - --directory "$machine_checkout" --no-same-owner --warning=no-unknown-keyword
}

install_sentinel() {
    local install_options=(--yes --decoders "${NATIVE_SMOKE_DECODERS:-none}")
    if is_mac; then
        (cd "$checkout" && ./install.sh "${install_options[@]}")
        return
    fi
    copy_checkout
    (cd "$machine_checkout" && ./install.sh "${install_options[@]}")
}

# The leg's sdr-manager-local deployment from SENTINEL_E2E_SECTIONS (service
# unless listed as absent).
sdr_manager_local_deployment() {
    case ",${SENTINEL_E2E_SECTIONS:-}," in
        *,sdr-manager-local:absent,*) echo absent ;;
        *) echo service ;;
    esac
}

leg_marker="# native-smoke: this leg's deployment"

# Switch SDR Manager on or off for this leg, so `sentinel restart` leaves it as
# the leg wants it.
set_sdr_manager_local() {
    local wanted="$1" plist="$launch_agents_directory/$sdr_manager_local_label.plist"
    local parked_plist="$launch_agents_directory/$sdr_manager_local_label$parked_plist_suffix"
    if ! is_mac; then
        # Disabled, sentinel.target no longer pulls it in.
        if [[ "$wanted" == absent ]]; then
            in_machine systemctl disable --now sentinel-sdr-manager-local.service
        else
            in_machine systemctl enable sentinel-sdr-manager-local.service
        fi
        return
    fi
    if [[ "$wanted" == absent ]]; then
        launchctl bootout "$launchd_domain/$sdr_manager_local_label" 2>/dev/null || true
        if [[ -f "$plist" ]]; then mv "$plist" "$parked_plist"; fi
    elif [[ -f "$parked_plist" ]]; then
        mv "$parked_plist" "$plist"
    fi
}

# Re-runnable, so one machine can run every leg by hand: the block a previous
# run appended is replaced, and SDR Manager switched back on.
configure_leg() {
    local env_file
    env_file="$(in_machine "$sentinel_command" config path)"
    # awk, not sed -i, whose options differ between GNU and BSD. `cat >` keeps
    # the file's owner and mode.
    # shellcheck disable=SC2016 # $1 and $2 are the inner sh's arguments.
    in_machine sh -c 'awk -v marker="$1" "\$0 == marker { exit } { print }" "$2" >"$2.leg" \
        && cat "$2.leg" >"$2" && rm "$2.leg"' sh "$leg_marker" "$env_file"
    # shellcheck disable=SC2016 # $1 is the inner sh's argument.
    in_machine sh -c 'cat >>"$1"' sh "$env_file" <<EOF
$leg_marker
SENTINEL_COMPONENTS=${NATIVE_SMOKE_COMPONENTS:-}
SENTINEL_MODE=${NATIVE_SMOKE_MODE:-full}
# No dongle in CI: SDR Manager shows two simulated ones.
SDR_MANAGER_LOCAL_HARDWARE=fake
EOF
    echo "$env_file now ends with:"
    # shellcheck disable=SC2016 # $0 is awk's record, not the shell's.
    in_machine awk -v marker="$leg_marker" '$0 == marker { found = 1 } found' "$env_file"
    set_sdr_manager_local "$(sdr_manager_local_deployment)"
    in_machine "$sentinel_command" restart
}

wait_for_app() {
    for _attempt in $(seq 1 90); do
        if in_machine curl -fsS http://127.0.0.1:8080/health >/dev/null 2>&1; then return 0; fi
        sleep 2
    done
    fail "the main app never answered /health"
}

# A route of each section's own that answers JSON once it is up. A case, not
# an associative array: macOS still ships bash 3.2.
probe_path() {
    case "$1" in
        space) echo /api/space/daynight ;;
        land) echo /api/land/aprs/stations ;;
        air) echo /api/air/tracking ;;
        sea) echo /api/sea/ais-key ;;
        sdr) echo /api/sdr/groups ;;
        radio) echo /api/sdr/radios ;;
        sdr-manager-remote) echo /api/sdr-manager/remote/hosts ;;
        sdr-manager-local) echo /api/sdr-manager/local/auth/state ;;
        *) fail "no probe for $1" ;;
    esac
}

# Each `<id>:service` in SENTINEL_E2E_SECTIONS must be listed by
# /api/app/sections and answer a route of its own.
wait_for_sections() {
    local services
    services="$(echo "${SENTINEL_E2E_SECTIONS:-}" | tr ',' '\n' | sed -n 's/:service$//p')"
    all_registered() {
        local sections service probe_body
        sections="$(curl -fsS -H "$browser_header" "$web_url/api/app/sections")" || return 1
        for service in $services; do
            # The radio hub is not a section, so it is never listed — only probed.
            if [[ "$service" != radio ]] && ! grep -q "\"id\":\"$service\"" <<<"$sections"; then return 1; fi
            # JSON, not the SPA's index.html, which bare paths fall through to.
            probe_body="$(curl -fsS -H "$browser_header" "$web_url$(probe_path "$service")")" || return 1
            grep -q '^[[{]' <<<"$probe_body" || return 1
        done
    }
    for _attempt in $(seq 1 90); do
        if all_registered; then return 0; fi
        sleep 2
    done
    fail "the sections ($services) never answered behind the main app"
}

# Each running Sentinel process as "<name> <pid>": systemd units on Linux,
# LaunchAgents on a Mac.
running_processes() {
    local unit
    if is_mac; then
        # `launchctl list` prints PID, last exit status and label; PID is "-"
        # for an agent that isn't running.
        launchctl list | awk '$3 ~ /^uk\.sentinel\./ && $1 != "-" { print $3, $1 }'
        return
    fi
    for unit in $(in_machine systemctl list-units --plain --no-legend --state=active 'sentinel-*.service' \
        | awk '{ print $1 }'); do
        echo "$unit $(in_machine systemctl show --property MainPID --value "$unit")"
    done
}

# No Sentinel process runs as root: on Linux everything runs as the
# sentinel account, on a Mac as the user who installed it.
check_no_root_processes() {
    local process_list process_name process_id user_id
    process_list="$(running_processes)"
    [[ -n "$process_list" ]] || fail "no Sentinel process is running"
    while read -r process_name process_id; do
        user_id="$(in_machine ps -o uid= -p "$process_id" | tr -d ' ')"
        echo "$process_name runs as user id $user_id"
        [[ "$user_id" != 0 ]] || fail "$process_name runs as root"
    done <<<"$process_list"
}

# What the loopback service listener must do: /health answers, /internal/
# is 404 to a caller with no credential (the guard hides it) and reaches the
# app with a wrong one (401), and the web listener never routes /internal/.
check_listeners() {
    local health internal internal_wrong_credential public_internal
    health="$(in_machine curl -sS -o /dev/null -w '%{http_code}' "$service_listener_url/health")"
    internal="$(in_machine curl -sS -o /dev/null -w '%{http_code}' \
        "$service_listener_url/internal/settings/secrets/sea/aisstreamApiKey")"
    internal_wrong_credential="$(in_machine curl -sS -o /dev/null -w '%{http_code}' \
        -H 'Authorization: Bearer not-a-credential' \
        "$service_listener_url/internal/settings/secrets/sea/aisstreamApiKey")"
    public_internal="$(curl -sS -o /dev/null -w '%{http_code}' "$web_url/internal/settings/secrets/sea/aisstreamApiKey")"
    echo "service listener /health $health, /internal/ $internal (wrong credential $internal_wrong_credential);" \
        "web /internal/ $public_internal"
    if [[ "$health" != 200 || "$internal" != 404 || "$internal_wrong_credential" != 401 \
        || "$public_internal" != 404 ]]; then
        fail "the main app's listeners answered unexpectedly"
    fi
}

decoder_is_running() {
    if is_mac; then
        local agent_state
        agent_state="$(launchctl print "$launchd_domain/uk.sentinel.decoder.$1" 2>/dev/null)" || return 1
        grep -q 'state = running' <<<"$agent_state"
    else
        in_machine systemctl is-active --quiet "sentinel-decoder@$1.service"
    fi
}

# Every decoder install.sh was asked for is built, switched on and running
# (in this leg: with no dongle, each waits for the radio hub to start it).
check_decoders() {
    local decoder_kind requested_kinds
    case "${NATIVE_SMOKE_DECODERS:-none}" in
        none) return 0 ;;
        all) set -- aprs ais adsb ;;
        *) IFS=, read -r -a requested_kinds <<<"$NATIVE_SMOKE_DECODERS" && set -- "${requested_kinds[@]}" ;;
    esac
    for decoder_kind in "$@"; do
        decoder_is_running "$decoder_kind" || fail "the $decoder_kind decoder isn't running"
        echo "the $decoder_kind decoder is running"
    done
}

show_logs() {
    local log_file
    in_machine "$sentinel_command" status || true
    if ! is_mac; then
        in_machine journalctl --no-pager --output short-iso --unit 'sentinel*' || true
        return
    fi
    for log_file in "$HOME"/Library/Logs/Sentinel/*.log; do
        [[ -f "$log_file" ]] || continue
        echo "::group::$log_file"
        tail -n 300 "$log_file"
        echo "::endgroup::"
    done
}

remove_machine() {
    in_machine "$sentinel_command" uninstall --yes
}

case "${1:-}" in
    up) start_machine ;;
    install) install_sentinel ;;
    configure) configure_leg ;;
    wait)
        wait_for_app
        wait_for_sections
        ;;
    check)
        check_no_root_processes
        check_listeners
        check_decoders
        ;;
    logs) show_logs ;;
    down) remove_machine ;;
    *)
        awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
        exit 2
        ;;
esac
