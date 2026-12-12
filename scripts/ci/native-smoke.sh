#!/usr/bin/env bash
# Drive a native Sentinel install (ADR 0009) inside a disposable systemd
# container, for the native-smoke CI job. Each step is a subcommand, so CI can
# run them as separate steps and a developer can run them by hand:
#
#   scripts/ci/native-smoke.sh up           build the image and start the machine
#   scripts/ci/native-smoke.sh install      copy this checkout in and run ./install.sh
#   scripts/ci/native-smoke.sh configure    apply the leg's settings to sentinel.env, restart
#   scripts/ci/native-smoke.sh wait         until the app and the leg's sections answer
#   scripts/ci/native-smoke.sh check        no root processes, the listeners' path rules, the decoders run
#   scripts/ci/native-smoke.sh logs         sentinel status and every unit's journal
#   scripts/ci/native-smoke.sh down         remove the machine
#
# Settings, all optional:
#   NATIVE_SMOKE_DECODERS        install.sh --decoders list (default none)
#   NATIVE_SMOKE_COMPONENTS      SENTINEL_COMPONENTS for the main app (default: all)
#   NATIVE_SMOKE_MODE            SENTINEL_MODE (default full)
#   SENTINEL_E2E_SECTIONS        the leg's deployment, as the e2e specs read it;
#                                sdr-manager-local:absent masks its unit, and
#                                :service runs it with simulated dongles
#   NATIVE_SMOKE_NETWORK         host (default, as CI runs it: the machine's
#                                ports are the runner's) or publish (the web
#                                listener only, for Docker Desktop on a Mac)
#   NATIVE_SMOKE_WEB_PORT        the host port publish puts it on (default 8080)
#   NATIVE_SMOKE_CA_BUNDLE       an extra CA certificate to trust inside the
#                                machine, for a network behind a TLS proxy
set -euo pipefail

checkout="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
image_name=sentinel-native-smoke
container_name=sentinel-native-smoke
# Where the checkout lands in the machine: outside any home folder, so the
# sentinel account can reach it, as docs/native-install.md advises.
machine_checkout=/opt/sentinel
# The main app's web listener, as the runner reaches it.
web_port="${NATIVE_SMOKE_WEB_PORT:-8080}"
web_url="http://localhost:$web_port"
service_listener_url=http://127.0.0.1:8081
browser_header='Sec-Fetch-Site: same-origin'

fail() {
    echo "::error::$*" >&2
    exit 1
}

in_machine() {
    docker exec "$container_name" "$@"
}

as_installer() {
    docker exec --user installer --workdir "$machine_checkout" "$container_name" "$@"
}

start_machine() {
    local network_options=(--network host)
    if [[ "${NATIVE_SMOKE_NETWORK:-host}" == publish ]]; then
        network_options=(--publish "$web_port:8080")
    fi
    docker build --tag "$image_name" "$checkout/scripts/ci/native-smoke"
    docker rm --force "$container_name" >/dev/null 2>&1 || true
    # Privileged with the host's cgroup namespace: systemd as PID 1 needs to
    # manage cgroups, and the units' hardening (PrivateDevices, DevicePolicy)
    # needs the namespaces it sets up.
    docker run --detach --name "$container_name" --privileged --cgroupns=host \
        --tmpfs /run --tmpfs /run/lock "${network_options[@]}" "$image_name" >/dev/null
    for _attempt in $(seq 1 60); do
        state="$(in_machine systemctl is-system-running 2>/dev/null || true)"
        case "$state" in
            running | degraded)
                echo "systemd is up ($state)"
                trust_extra_ca
                return 0
                ;;
        esac
        sleep 1
    done
    fail "systemd never came up in the machine"
}

trust_extra_ca() {
    [[ -n "${NATIVE_SMOKE_CA_BUNDLE:-}" ]] || return 0
    docker cp "$NATIVE_SMOKE_CA_BUNDLE" "$container_name:/usr/local/share/ca-certificates/native-smoke-extra.crt"
    in_machine update-ca-certificates >/dev/null
}

# The files git would commit (tracked and new, not ignored), so no
# node_modules, venv or build output of the host's goes in.
copy_checkout() {
    in_machine install -d -o installer -g installer "$machine_checkout"
    (cd "$checkout" && git ls-files -z --cached --others --exclude-standard \
        | while IFS= read -r -d '' tracked_file; do
            # A file deleted in the working tree is still listed until committed.
            [[ -e "$tracked_file" ]] && printf '%s\0' "$tracked_file"
        done \
        | COPYFILE_DISABLE=1 tar --create --null --files-from - --file -) \
        | docker exec --interactive --user installer "$container_name" tar --extract --file - \
            --directory "$machine_checkout" --no-same-owner --warning=no-unknown-keyword
}

install_sentinel() {
    copy_checkout
    as_installer ./install.sh --yes --decoders "${NATIVE_SMOKE_DECODERS:-none}"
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

# Re-runnable, so one machine can run every leg by hand: the block a previous
# run appended is replaced, and SDR Manager switched back on.
configure_leg() {
    local env_file
    env_file="$(in_machine sentinel config path)"
    in_machine sed -i "/^$leg_marker\$/,\$d" "$env_file"
    # --interactive, or docker exec drops the heredoc.
    docker exec --interactive "$container_name" sh -c "cat >>'$env_file'" <<EOF
$leg_marker
SENTINEL_COMPONENTS=${NATIVE_SMOKE_COMPONENTS:-}
SENTINEL_MODE=${NATIVE_SMOKE_MODE:-full}
# No dongle in CI: SDR Manager shows two simulated ones.
SDR_MANAGER_LOCAL_HARDWARE=fake
EOF
    echo "$env_file now ends with:"
    in_machine sed -n "/^$leg_marker\$/,\$p" "$env_file"
    # Disabled, sentinel.target no longer pulls it in, so `sentinel restart`
    # leaves it stopped.
    if [[ "$(sdr_manager_local_deployment)" == absent ]]; then
        in_machine systemctl disable --now sentinel-sdr-manager-local.service
    else
        in_machine systemctl enable sentinel-sdr-manager-local.service
    fi
    in_machine sentinel restart
}

# From inside the machine: the guard answers /health only to loopback and the
# operator, and through published ports the runner is a LAN caller.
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
# /api/app/sections and answer a route of its own: the same wait as the
# gateway-smoke job's, against the native front door.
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

# No Sentinel process runs as root: everything runs as the sentinel account.
check_no_root_processes() {
    local unit main_pid user_id
    for unit in $(in_machine systemctl list-units --plain --no-legend --state=active 'sentinel-*.service' \
        | awk '{ print $1 }'); do
        main_pid="$(in_machine systemctl show --property MainPID --value "$unit")"
        # shellcheck disable=SC2016 # $2 is awk's field, not the shell's.
        user_id="$(in_machine awk '/^Uid:/ { print $2 }' "/proc/$main_pid/status")"
        echo "$unit runs as user id $user_id"
        [[ "$user_id" != 0 ]] || fail "$unit runs as root"
    done
}

# What the gateway-smoke job checks of Caddy's :8443 service entrypoint, of
# the loopback service listener that replaces it: /health answers, /internal/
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

# Every decoder install.sh was asked for is built, switched on and running
# (in this leg: with no dongle, each waits for the radio hub to start it).
check_decoders() {
    local decoder_kind
    case "${NATIVE_SMOKE_DECODERS:-none}" in
        none) return 0 ;;
        all) set -- aprs ais adsb ;;
        *) IFS=, read -r -a requested_kinds <<<"$NATIVE_SMOKE_DECODERS" && set -- "${requested_kinds[@]}" ;;
    esac
    for decoder_kind in "$@"; do
        in_machine systemctl is-active --quiet "sentinel-decoder@$decoder_kind.service" \
            || fail "the $decoder_kind decoder isn't running"
        echo "the $decoder_kind decoder is running"
    done
}

show_logs() {
    in_machine sentinel status || true
    in_machine journalctl --no-pager --output short-iso --unit 'sentinel*' || true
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
    down) docker rm --force "$container_name" >/dev/null ;;
    *)
        awk 'NR > 1 && /^#/ { sub(/^# ?/, ""); print; next } NR > 1 { exit }' "$0"
        exit 2
        ;;
esac
