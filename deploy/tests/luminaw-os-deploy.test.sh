#!/usr/bin/env bash
# Tests deploy/runner/luminaw-os-deploy against throwaway git repositories: it
# rejects bad arguments, refuses a commit that is not on the environment's
# branch, and on a commit of that branch checks it out and runs deploy-app.sh
# with the environment and digest. The front form runs deploy-front.sh from
# the production checkout without moving it. Needs bash and git only.
# Run: bash deploy/tests/luminaw-os-deploy.test.sh
set -euo pipefail

SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/runner/luminaw-os-deploy"
T="$(mktemp -d /tmp/os-deploy-test.XXXXXX)"
trap 'rm -rf "$T"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.test GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.test
DIGEST="sha256:$(printf 'a%.0s' $(seq 64))"
fail() { echo "FAIL: $*" >&2; exit 1; }

git init -q -b stg "$T/origin"
mkdir -p "$T/origin/deploy/scripts"
cat > "$T/origin/deploy/scripts/deploy-app.sh" <<'SH'
echo "deployed $1 $2 at $(git rev-parse HEAD)" > "$(dirname "$0")/../../../ran"
SH
cat > "$T/origin/deploy/scripts/deploy-front.sh" <<'SH'
echo "front $1 at $(git rev-parse HEAD)" > "$(dirname "$0")/../../../front-ran"
SH
git -C "$T/origin" add -A && git -C "$T/origin" commit -q -m stg
ON_STG="$(git -C "$T/origin" rev-parse HEAD)"
git -C "$T/origin" checkout -q -b feature
git -C "$T/origin" commit -q --allow-empty -m feature
OFF_STG="$(git -C "$T/origin" rev-parse HEAD)"
git -C "$T/origin" checkout -q stg
git clone -q "$T/origin" "$T/root/staging"

run() { LUMINAW_OS_ROOT="$T/root" bash "$SCRIPT" "$@"; }

run stg "$ON_STG" 2>/dev/null && fail "accepted two arguments"
run dev "$ON_STG" "$DIGEST" 2>/dev/null && fail "accepted environment dev"
run stg "${ON_STG:0:7}" "$DIGEST" 2>/dev/null && fail "accepted a short sha"
run stg "$ON_STG" "sha256:abc" 2>/dev/null && fail "accepted a bad digest"
run stg "$ON_STG; rm -rf /" "$DIGEST" 2>/dev/null && fail "accepted shell text in the sha"

run stg "$OFF_STG" "$DIGEST" 2>/dev/null && fail "deployed a commit that is not on stg"
[ ! -e "$T/root/ran" ] || fail "deploy-app.sh ran for a commit off stg"

run stg "$ON_STG" "$DIGEST" || fail "refused a commit on stg"
[ "$(cat "$T/root/ran")" = "deployed stg $DIGEST at $ON_STG" ] || fail "unexpected deploy: $(cat "$T/root/ran")"

git clone -q "$T/origin" "$T/root/production"
run front 2>/dev/null && fail "accepted front without a digest"
run front "sha256:abc" 2>/dev/null && fail "accepted front with a bad digest"
run front "$DIGEST" extra 2>/dev/null && fail "accepted front with three arguments"
[ ! -e "$T/root/front-ran" ] || fail "deploy-front.sh ran for bad arguments"
run front "$DIGEST" || fail "refused a front deploy"
[ "$(cat "$T/root/front-ran")" = "front $DIGEST at $ON_STG" ] || fail "unexpected front deploy: $(cat "$T/root/front-ran")"

echo "luminaw-os-deploy: all tests passed"
