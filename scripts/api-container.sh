#!/usr/bin/env bash
# Runs a command in the api service of compose.yml (the `dev` stage of
# api/Dockerfile, api/ mounted at /app), so api/package.json never needs
# Python or uv on the workstation (container dependencies standard).
#
# Usage: scripts/api-container.sh [--db] [--write] [--tty] -- <command...>
#   --db     start the dependencies first (PostgreSQL, Mailpit and the
#            migrate service); without it the command runs with --no-deps
#   --write  run as the host user, for commands that write into api/
#   --tty    keep a terminal attached (shells)
set -euo pipefail

root="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)"
deps=(--no-deps)
user=()
tty=(-T)
while [[ $# -gt 0 ]]; do
  case "$1" in
    --db) deps=() ;;
    --write) user=(--user "$(id -u):$(id -g)" -e UV_CACHE_DIR=/tmp/uv-cache) ;;
    --tty) tty=() ;;
    --) shift; break ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done
[[ $# -gt 0 ]] || { echo "Usage: $0 [--db] [--write] [--tty] -- <command...>" >&2; exit 2; }

if [[ ! -f "$root/.env.local" ]]; then
  echo "Missing $root/.env.local: copy .env.example to .env.local first." >&2
  exit 1
fi

exec docker compose --project-directory "$root" --env-file "$root/.env.local" \
  run --rm "${tty[@]}" "${deps[@]}" "${user[@]}" api "$@"
