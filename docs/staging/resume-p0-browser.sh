#!/usr/bin/env bash
# Run on the authorized runner as root, solely to switch to the rootless socket owner.
set -euo pipefail
umask 077

[[ "$EUID" == 0 && ( $# == 2 || $# == 3 ) ]] || { echo 'Usage (root): resume-p0-browser.sh CANDIDATE_EXPORT FRONTEND_IMAGE [full|focused]'; exit 2; }
scope=${3:-full}
[[ "$scope" == full || "$scope" == focused ]] || { echo 'Unknown browser scope.'; exit 2; }
candidate=$(cd "$1" && pwd -P)
overlay=$(cd -- "$(dirname -- "$0")" && pwd -P)
socket=${P0_DOCKER_SOCKET:-/run/user/1002/docker.sock}
[[ "$socket" =~ ^/run/user/[0-9]+/docker\.sock$ && -S "$socket" ]] || { echo 'A local rootless Docker socket is required.'; exit 2; }
uid=$(stat -Lc '%u' -- "$socket")
[[ "$uid" != 0 && "$socket" == "/run/user/$uid/docker.sock" ]] || { echo 'Rootless socket ownership mismatch.'; exit 2; }
account=$(getent passwd "$uid")
IFS=: read -r user _ account_uid gid _ _ _ <<< "$account"
[[ -n "$user" && "$account_uid" == "$uid" && "$gid" =~ ^[0-9]+$ ]] || { echo 'Cannot resolve rootless socket owner.'; exit 2; }
[[ ! -e "$candidate/.git" && ! -e "$candidate/frontend/node_modules" ]] || { echo 'Use a clean immutable source export.'; exit 2; }
scratch=$(mktemp -d /tmp/petroleum-p0-browser.XXXXXXXX)
trap 'rm -rf -- "$scratch"' EXIT
cd "$scratch"
for dir in "$candidate/frontend" "$candidate/backend"; do
  [[ -d "$dir" && ! -L "$dir" ]] || exit 2
  [[ -z $(find "$dir" -type l -o -name '.env' -o -name '.env.*' ! -name '.env.example' -o -name '.npmrc' -o -name '.bundle' -o -name 'master.key') ]] ||
    { echo 'Unexpected links or local configuration in the export.'; exit 2; }
done

mkdir "$scratch/source" "$scratch/overlay" "$scratch/docker" "$scratch/tmp" "$scratch/home"
cp -R -- "$candidate/frontend" "$candidate/backend" "$scratch/source/"
cp -- "$overlay/run-p0-acceptance.sh" "$overlay/p0-visual-boundaries.spec.ts" "$scratch/overlay/"
for spec in academic cms visual-pages website-media; do
  cp -- "$overlay/../../frontend/e2e/$spec.spec.ts" "$scratch/overlay/"
done
chown -hR -- "$uid:$gid" "$scratch"

runuser -u "$user" -- env -i PATH=/usr/bin:/bin HOME="$scratch/home" TMPDIR="$scratch/tmp" \
  XDG_RUNTIME_DIR="${socket%/*}" DOCKER_CONFIG="$scratch/docker" \
  bash -eu -c '
    socket=$1; scratch=$2; export P0_BROWSER_SCOPE=$3; shift 3
    cd "$scratch"
    docker context create p0-browser --docker "host=unix://$socket" >/dev/null
    export DOCKER_CONTEXT=p0-browser
    image_id() { docker image inspect --format "{{.Id}}" "$1"; }
    P0_FRONTEND_IMAGE=$(image_id "$1")
    P0_NODE_TEST_IMAGE=$(image_id "$2")
    P0_RUBY_TEST_IMAGE=$(image_id "$3")
    P0_POSTGRES_IMAGE=$(image_id "$4")
    export P0_FRONTEND_IMAGE P0_NODE_TEST_IMAGE P0_RUBY_TEST_IMAGE P0_POSTGRES_IMAGE
    exec bash "$scratch/overlay/run-p0-acceptance.sh" "$scratch/source" browser
  ' bash "$socket" "$scratch" "$scope" "$2" "${P0_NODE_TEST_IMAGE:-petroleum-p0-node-test:lib-001}" \
    "${P0_RUBY_TEST_IMAGE:-petroleum-p0-ruby-test:lib-001}" "${P0_POSTGRES_IMAGE:-postgres:17.9-bookworm}"
