#!/usr/bin/env bash
# Install this app on this machine, or run it again after a change.
#
# Copy this file to the root of an app that mounts sentinel-platform at
# sentinel/, as install.sh. It fetches the submodules a plain `git clone`
# leaves empty, then runs the platform's installer, which takes the options:
# ./install.sh --help lists them.
set -euo pipefail

app_root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Only submodules never fetched (`-`): one checked out at another commit may be
# someone's work in progress. Not --recursive: the suite's sections have a
# platform submodule of their own, and only the suite's copy is used.
missing_submodules="$(git -C "$app_root" submodule status | awk '/^-/ { print $2 }')"
while IFS= read -r submodule; do
    [[ -n "$submodule" ]] || continue
    git -C "$app_root" submodule update --init -- "$submodule" </dev/null
done <<<"$missing_submodules"

exec "$app_root/sentinel/install.sh" "$@"
