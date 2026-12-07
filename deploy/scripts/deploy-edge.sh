#!/usr/bin/env bash
# Install and reload the shared edge (deploy/edge) into /opt/shared-edge.
# Run by a person with sudo from a checkout of this repo, never by CD:
#   sudo bash deploy/scripts/deploy-edge.sh [--check] [--skip-missing-tls] [--create-networks]
#     --check             validate only: networks, certificates, nginx -t. Changes nothing.
#     --skip-missing-tls  leave out a site's *.tls.conf when its certificate does not
#                         exist yet (first step of a new hostname: port 80 serves the
#                         ACME challenge, then issue the certificate and run again).
#     --create-networks   create the edge and private product networks that do not
#                         exist yet, with their fixed subnets. Never touches a
#                         network that exists.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC="${here%/*}/edge"
DEST="${SHARED_EDGE_DIR:-/opt/shared-edge}"
IMAGE="$(sed -n 's/^[[:space:]]*image:[[:space:]]*//p' "$SRC/compose.yml" | head -n 1)"
CHECK=false SKIP_TLS=false CREATE_NETS=false
for arg in "$@"; do
  case "$arg" in
    --check) CHECK=true ;;
    --skip-missing-tls) SKIP_TLS=true ;;
    --create-networks) CREATE_NETS=true ;;
    *) echo "unknown option $arg" >&2; exit 2 ;;
  esac
done
[ "$(id -u)" = 0 ] || { echo "run with sudo: the edge files belong to root" >&2; exit 1; }

# Each product trusts X-Real-IP only from its own subnet, so these never change
# without the matching change in that product's proxy.
declare -A SUBNETS=(
  [terracore-edge]=172.30.10.0/24
  [okroot-edge]=172.30.20.0/24
  [mikairo-edge]=172.30.30.0/24
  [luminaw-os-edge]=172.30.40.0/24
  # Private networks between Lúmina OS production and one product's production
  # proxy (LW-STD-IPI ADR-013). The edge never joins them.
  [luminaw-os-mikairo]=172.30.50.0/24
  [luminaw-os-terracore]=172.30.60.0/24
  [luminaw-os-okroot]=172.30.70.0/24
)
bad=0
for net in "${!SUBNETS[@]}"; do
  want="${SUBNETS[$net]}"
  if have="$(docker network inspect "$net" --format '{{range .IPAM.Config}}{{.Subnet}}{{end}}' 2>/dev/null)"; then
    if [ "$have" != "$want" ]; then
      echo "ERROR: $net is on $have, expected $want. Recreate it once its members are detached:" >&2
      echo "  docker network rm $net && docker network create --subnet $want $net" >&2
      bad=1
    fi
  elif [ "$CREATE_NETS" = true ] && [ "$CHECK" = false ]; then
    docker network create --driver bridge --subnet "$want" "$net" >/dev/null
    echo "created $net on $want"
  else
    echo "ERROR: network $net is missing (create it: --create-networks)" >&2
    bad=1
  fi
done
[ "$bad" = 0 ] || exit 1

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
cp -r "$SRC/nginx" "$STAGE/nginx"
cp "$SRC/compose.yml" "$STAGE/compose.yml"

missing=0
for tls in "$STAGE"/nginx/sites/*.tls.conf; do
  absent=""
  while read -r cert; do
    [ -s "$cert" ] || absent="$absent $cert"
  done < <(sed -n 's/^[[:space:]]*ssl_certificate\(_key\)\{0,1\}[[:space:]]\{1,\}\([^;]*\);.*/\2/p' "$tls")
  [ -z "$absent" ] && continue
  if [ "$SKIP_TLS" = true ]; then
    echo "skipping $(basename "$tls"): missing$absent"
    rm "$tls"
  else
    echo "ERROR: $(basename "$tls") needs$absent (issue it, or pass --skip-missing-tls)" >&2
    missing=1
  fi
done
[ "$missing" = 0 ] || exit 1

docker run --rm \
  -v "$STAGE/nginx:/etc/nginx/edge:ro" \
  -v /etc/letsencrypt:/etc/letsencrypt:ro \
  "$IMAGE" nginx -t -q -c /etc/nginx/edge/nginx.conf
echo "configuration valid: $(cd "$STAGE/nginx/sites" && echo *.conf)"
[ "$CHECK" = true ] && exit 0

install -d -m 755 "$DEST" "$DEST/backups"
install -d -o deploy -g deploy -m 755 "$DEST/acme"
if [ -d "$DEST/nginx" ] || [ -f "$DEST/compose.yml" ]; then
  backup="$DEST/backups/$(date -u +%Y%m%dT%H%M%SZ)"
  mkdir -p "$backup"
  cp -a "$DEST/nginx" "$DEST/compose.yml" "$backup/" 2>/dev/null || true
  echo "previous config saved in $backup"
fi
rm -rf "$DEST/nginx.new"
cp -r "$STAGE/nginx" "$DEST/nginx.new"
chown -R root:deploy "$DEST/nginx.new"
find "$DEST/nginx.new" -type d -exec chmod 750 {} +
find "$DEST/nginx.new" -type f -exec chmod 640 {} +
# Swap the contents, not the directory: the container bind-mounts
# $DEST/nginx, and a replaced directory leaves it on the deleted inode, so the
# reload below would read an empty /etc/nginx/edge.
install -d -o root -g deploy -m 750 "$DEST/nginx"
find "$DEST/nginx" -mindepth 1 -delete
cp -a "$DEST/nginx.new/." "$DEST/nginx/"
rm -rf "$DEST/nginx.new"
install -o root -g deploy -m 640 "$STAGE/compose.yml" "$DEST/compose.yml"

# `up -d` recreates the container only when compose.yml changed; the reload
# picks up nginx changes.
docker compose -f "$DEST/compose.yml" up -d
docker exec shared-edge nginx -t -q -c /etc/nginx/edge/nginx.conf
docker exec shared-edge nginx -s reload -c /etc/nginx/edge/nginx.conf
echo "shared-edge up and reloaded"
