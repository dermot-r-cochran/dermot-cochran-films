#!/bin/bash
# Deploy site/ from this cPanel clone into the films subdomain docroot.
#
# Run by .cpanel.yml (cPanel "Deploy HEAD Commit") and by
# scripts/cpanel-autopull.sh (the nightly cron). Does the same as
# scripts/deploy.mjs, but on the server, with no upload URL.
#
# It NEVER deletes anything: it copies files over the top of the docroot.
# media/ (the MP4s and posters), .htaccess, .user.ini, php.ini, .well-known/
# and cgi-bin/ are left alone. A page removed from site/ stays on the server
# until it is trashed there by hand.
#
# The docroot is found from $HOME, so no account name is written here
# (this repository is public).

set -euo pipefail

REPO=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)
DOCROOT="${HOME:?HOME is not set}/films.dermotcochran.com"
DOMAIN="https://films.dermotcochran.com/"

fail() { printf 'cpanel-deploy: %s\n' "$*" >&2; exit 1; }

[[ -d "$DOCROOT" ]] || fail "docroot $DOCROOT does not exist"
[[ -d "$REPO/site" ]] || fail "no site/ in $REPO"
[[ ! -e "$REPO/site/media" ]] || fail "site/media exists; media belongs on the server only"

cd "$REPO"
VERSION=$(git describe --tags --always --dirty)
COMMIT=$(git rev-parse HEAD)

BUILD=$(mktemp -d "${TMPDIR:-/tmp}/films-build.XXXXXX")
trap 'rm -rf "$BUILD"' EXIT
cp -R site/. "$BUILD/"
find "$BUILD" -type f \( -name '*.html' -o -name '*.css' \) \
  -exec sed -i "s/__SITE_VERSION__/$VERSION/g" {} +
printf 'version: %s\ncommit: %s\nbuilt: %s\ndomain: %s\n' \
  "$VERSION" "$COMMIT" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$DOMAIN" >"$BUILD/version.txt"

# Copy over the top; no --delete, ever. version.txt goes last so it only
# changes once every page has landed.
(cd "$BUILD" && find . -type d -exec mkdir -p "$DOCROOT/{}" \;)
(cd "$BUILD" && find . -type f ! -name version.txt -exec cp -f {} "$DOCROOT/{}" \;)
cp -f "$BUILD/version.txt" "$DOCROOT/version.txt"

printf 'cpanel-deploy: deployed %s to %s\n' "$VERSION" "$DOCROOT"
