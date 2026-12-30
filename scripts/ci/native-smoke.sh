#!/usr/bin/env bash
# Install the suite on this machine for real, for CI's native-smoke jobs: from a
# copy of this checkout in /opt/sentinel-suite, under systemd. Only for a
# throwaway Linux machine such as a CI runner, so it refuses to run unless
# NATIVE_SMOKE_TARGET=host. Each step is a subcommand:
#
#   scripts/ci/native-smoke.sh install      copy the checkout and run ./install.sh
#   scripts/ci/native-smoke.sh configure    put the leg's settings in sentinel.env and restart
#   scripts/ci/native-smoke.sh wait         until the app and the leg's components answer
#   scripts/ci/native-smoke.sh check        no root processes, the listeners' path rules, the decoders run
#   scripts/ci/native-smoke.sh logs         the status and log of every process
#
# Settings:
#   NATIVE_SMOKE_TARGET      must be host: the confirmation that this machine may be installed onto
#   NATIVE_SMOKE_DIRECTORY   where the checkout is copied (default /opt/sentinel-suite)
#   NATIVE_SMOKE_DECODERS    install.sh's --decoders (default none)
#   NATIVE_SMOKE_COMPONENTS  SENTINEL_COMPONENTS (default: what sentinel-app.json lists)
#   SENTINEL_E2E_SECTIONS    the leg's deployment, as the e2e specs read it. sdr-manager-local:absent
#                            switches SDR Manager off; :service runs it with simulated dongles
#
# The platform's sentinel/scripts/ci/native-smoke.sh does the same for the platform alone, whose
# names, ports and folder are fixed in it.
set -euo pipefail

checkout="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Outside any home folder, so the services' account can reach it.
machine_checkout="${NATIVE_SMOKE_DIRECTORY:-/opt/sentinel-suite}"
command_name=sentinel-suite
# sentinel-app.json's portBase, and the port after it.
web_url=http://localhost:8160
service_listener_url=http://127.0.0.1:8161
browser_header='Sec-Fetch-Site: same-origin'

fail() {
    echo "::error::$*" >&2
    exit 1
}

[[ "${NATIVE_SMOKE_TARGET:-}" == host ]] \
    || fail "this installs Sentinel Suite onto this machine; set NATIVE_SMOKE_TARGET=host to confirm"
[[ "$(ps -o comm= -p 1)" == systemd ]] || fail "this needs a Linux machine run by systemd"

# With .git, because install.sh asks git which submodules are missing.
copy_checkout() {
    sudo install -d -o "$(id -un)" -g "$(id -gn)" "$machine_checkout"
    tar --create --directory "$checkout" --exclude=./node_modules --exclude=./.venv --exclude=./.dev-data --file - . \
        | tar --extract --directory "$machine_checkout" --no-same-owner --file -
}

install_suite() {
    copy_checkout
    (cd "$machine_checkout" && ./install.sh --yes --decoders "${NATIVE_SMOKE_DECODERS:-none}")
}

is_deployed() {
    [[ ",${SENTINEL_E2E_SECTIONS:-}," != *",$1:absent,"* ]]
}

configure_leg() {
    local env_file
    env_file="$(sudo "$command_name" config path)"
    sudo tee -a "$env_file" <<SETTINGS

# native-smoke: this leg's deployment
${NATIVE_SMOKE_COMPONENTS:+SENTINEL_COMPONENTS=$NATIVE_SMOKE_COMPONENTS}
# No dongle in CI: SDR Manager shows two simulated ones.
SDR_MANAGER_LOCAL_HARDWARE=fake
SETTINGS
    if ! is_deployed sdr-manager-local; then
        # Disabled, the target no longer pulls it in.
        sudo systemctl disable --now "$command_name-sdr-manager-local.service"
    fi
    sudo "$command_name" restart
}

# A route of each component's own that answers JSON once it is up.
probe_path() {
    case "$1" in
        space) echo /api/space/daynight ;;
        comms) echo /api/comms/aprs/stations ;;
        air) echo /api/air/tracking ;;
        sea) echo /api/sea/status ;;
        sdr) echo /api/sdr/groups ;;
        radio) echo /api/sdr/radios ;;
        sdr-manager-remote) echo /api/sdr-manager/remote/hosts ;;
        sdr-manager-local) echo /api/sdr-manager/local/auth/state ;;
        *) fail "no probe for $1" ;;
    esac
}

all_components_answer() {
    local component component_path probe_body
    curl -fsS "$web_url/health" >/dev/null || return 1
    for component in $(tr ',' '\n' <<<"${SENTINEL_E2E_SECTIONS:-}" | sed -n 's/:service$//p'); do
        component_path="$(probe_path "$component")" || return 1
        probe_body="$(curl -fsS -H "$browser_header" "$web_url$component_path")" || return 1
        # JSON, not the web page, which unknown paths fall through to.
        [[ "$probe_body" =~ ^[[:space:]]*(\[|\{) ]] || return 1
    done
}

wait_for_components() {
    for _attempt in $(seq 1 90); do
        if all_components_answer 2>/dev/null; then return 0; fi
        sleep 2
    done
    all_components_answer || true
    fail "the app or one of its components never answered: ${SENTINEL_E2E_SECTIONS:-}"
}

check_no_root_processes() {
    local units unit process_id user_id
    units="$(systemctl list-units --plain --no-legend --state=active "$command_name-*.service" | awk '{ print $1 }')"
    [[ -n "$units" ]] || fail "no Sentinel Suite process is running"
    for unit in $units; do
        process_id="$(systemctl show --property MainPID --value "$unit")"
        user_id="$(ps -o uid= -p "$process_id" | tr -d ' ')"
        echo "$unit runs as user id $user_id"
        [[ "$user_id" != 0 ]] || fail "$unit runs as root"
    done
}

http_status() {
    curl -sS -o /dev/null -w '%{http_code}' "$@"
}

# /internal/ is a 404 to a caller with no credential (the guard hides it), reaches the app with a wrong
# one (401), and is never served on the web page's port.
check_listeners() {
    local registry_path='/internal/registry/services?kind=section' statuses
    statuses="$(http_status "$service_listener_url/health")"
    statuses+=" $(http_status "$service_listener_url$registry_path")"
    statuses+=" $(http_status -H 'Authorization: Bearer not-a-credential' "$service_listener_url$registry_path")"
    statuses+=" $(http_status "$web_url$registry_path")"
    echo "service listener's /health, /internal/, /internal/ with a wrong credential; web page's /internal/: $statuses"
    [[ "$statuses" == "200 404 401 404" ]] || fail "expected 200 404 401 404"
}

# With no dongle, each decoder waits for the radio hub to start it.
check_decoders() {
    local decoder_kind decoder_kinds="${NATIVE_SMOKE_DECODERS:-none}"
    case "$decoder_kinds" in
        none) return 0 ;;
        # install.sh builds the voice decoder only when it is named.
        all) decoder_kinds=aprs,ais,adsb ;;
    esac
    for decoder_kind in ${decoder_kinds//,/ }; do
        systemctl is-active --quiet "$command_name-decoder@$decoder_kind.service" \
            || fail "the $decoder_kind decoder isn't running"
        echo "the $decoder_kind decoder is running"
    done
}

case "${1:-}" in
    install) install_suite ;;
    configure) configure_leg ;;
    wait) wait_for_components ;;
    check)
        check_no_root_processes
        check_listeners
        check_decoders
        ;;
    logs)
        sudo "$command_name" status || true
        sudo journalctl --no-pager --output short-iso --unit "$command_name*" || true
        ;;
    *) fail "usage: $0 install|configure|wait|check|logs" ;;
esac
