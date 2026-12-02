#!/usr/bin/env bash
# Tests deploy/scripts/backup-db.sh with stub docker and rclone and a throwaway
# gpg key: the dump is encrypted before it touches disk, decrypts to the
# original, is copied off-host, and the script fails closed without a key or a
# remote. Needs bash and gpg only. Run: bash deploy/tests/backup-db.test.sh
set -euo pipefail

SCRIPT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/scripts/backup-db.sh"
T="$(mktemp -d /tmp/backup-test.XXXXXX)"
cleanup() { gpgconf --homedir "$T/gnupg" --kill gpg-agent >/dev/null 2>&1 || true; rm -rf "$T"; }
trap cleanup EXIT
mkdir -p "$T/bin" "$T/gnupg" "$T/remote"
chmod 700 "$T/gnupg"

cat > "$T/bin/docker" <<'EOF'
#!/bin/sh
[ -n "${FAIL_DUMP:-}" ] && { echo "pg_dump: failed" >&2; exit 1; }
printf 'PGDMP-fake-dump'
EOF
# rclone stub: copyto [--quiet] [--config X] SRC DEST, where DEST is remote:path.
cat > "$T/bin/rclone" <<EOF
#!/bin/sh
eval "last=\\\${\$#}"; eval "src=\\\${\$((\$# - 1))}"
dest="$T/remote/\${last#*:}"
mkdir -p "\$(dirname "\$dest")" && cp "\$src" "\$dest"
EOF
chmod +x "$T/bin/docker" "$T/bin/rclone"

gpg --batch --quiet --homedir "$T/gnupg" --passphrase '' --quick-gen-key backup-test@example.test default default never </dev/null
gpg --batch --quiet --homedir "$T/gnupg" --armor --export backup-test@example.test > "$T/public.asc"
printf 'POSTGRES_DB=luminaw_os\nPOSTGRES_USER=luminaw_os\nBACKUP_GPG_RECIPIENT_FILE=%s\nBACKUP_RCLONE_REMOTE=r2:bucket/prod\n' "$T/public.asc" > "$T/env"

run() { PATH="$T/bin:$PATH" LUMINAW_OS_ENV_FILE="$1" LUMINAW_OS_BACKUP_ROOT="$T/root" bash "$SCRIPT" prod </dev/null; }
fail() { echo "FAIL: $*" >&2; exit 1; }

run "$T/env" >/dev/null
file="$(ls "$T"/root/prod/daily/*.dump.gpg)"
grep -q PGDMP "$file" && fail "plaintext found in the backup"
[ "$(gpg --batch --quiet --homedir "$T/gnupg" --decrypt "$file" </dev/null)" = PGDMP-fake-dump ] || fail "backup does not decrypt to the dump"
[ "$(stat -c %a "$file")" = 600 ] || fail "backup is not mode 600"
[ -f "$T/remote/bucket/prod/daily/$(basename "$file")" ] || fail "backup not copied off-host"
echo "ok: encrypted, decryptable, private, copied"

sed 's#^BACKUP_GPG_RECIPIENT_FILE=.*#BACKUP_GPG_RECIPIENT_FILE=#' "$T/env" > "$T/env.nokey"
if run "$T/env.nokey" 2>/dev/null; then fail "ran without a public key"; fi
echo "ok: refuses to run without a public key"

sed '/^BACKUP_RCLONE_REMOTE=/d' "$T/env" > "$T/env.noremote"
if run "$T/env.noremote" >/dev/null 2>&1; then fail "succeeded without an off-host copy"; fi
echo "ok: fails when no off-host remote is set"

count="$(ls "$T/root/prod/daily" | wc -l)"
if FAIL_DUMP=1 run "$T/env" 2>/dev/null; then fail "succeeded when pg_dump failed"; fi
[ "$(ls "$T/root/prod/daily" | wc -l)" = "$count" ] || fail "a failed dump left a file behind"
echo "ok: a failed dump leaves nothing behind"
