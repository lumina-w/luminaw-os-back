#!/usr/bin/env bash
# Canonical copy: lumina-w/engineering-standards
# templates/devcontainer/install-standards.sh. Copy it to
# .devcontainer/install-standards.sh and run it from devcontainer.json:
#   "postCreateCommand": "bash .devcontainer/install-standards.sh"
#
# Installs the engineering-standards git hooks (layer 1) and Claude Code hooks
# (layer 2) in a repository with no root package.json. It fetches the pinned
# release into .lumina/engineering-standards (gitignored, inside the repo, so
# the hook symlinks are relative and work in the container and on the host),
# then runs its setup.sh. Idempotent: it re-checks out the pinned tag and
# setup.sh duplicates nothing.

set -euo pipefail

STANDARDS_REF="${STANDARDS_REF:-v1.12.0}"
STANDARDS_URL="${STANDARDS_URL:-https://github.com/lumina-w/engineering-standards.git}"

command -v git >/dev/null || { echo "install-standards: git is not installed in this image; add it to the dev stage." >&2; exit 1; }
root="$(git rev-parse --show-toplevel)"
dest="$root/.lumina/engineering-standards"

if ! grep -qxF '.lumina/' "$root/.gitignore" 2>/dev/null; then
  echo "install-standards: add a '.lumina/' line to .gitignore first." >&2
  exit 1
fi

if [ -d "$dest/.git" ]; then
  git -C "$dest" fetch --quiet --depth 1 origin "refs/tags/$STANDARDS_REF:refs/tags/$STANDARDS_REF"
  git -C "$dest" -c advice.detachedHead=false checkout --quiet "$STANDARDS_REF"
else
  mkdir -p "$(dirname "$dest")"
  git -c advice.detachedHead=false clone --quiet --depth 1 --branch "$STANDARDS_REF" "$STANDARDS_URL" "$dest"
fi

cd "$root"
bash "$dest/setup.sh" --claude
