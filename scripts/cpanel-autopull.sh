#!/bin/bash
# Nightly cron on the cPanel account: fast-forward this clone to origin/main
# and deploy only when main has moved since the last successful deploy.
#
# Cron line (installed 19-20 Dec 2026; the account's crontab is the record):
#   bash "$HOME/repositories/dermot-cochran-films/scripts/cpanel-autopull.sh"
#
# Silent when there is nothing to do or the deploy succeeds; prints (and so
# cron mails) only on failure. State and a short log live in
# $HOME/.films-autopull/. --force deploys even when nothing moved.

set -uo pipefail
PATH="$PATH:/usr/local/cpanel/3rdparty/bin:/usr/local/bin:/usr/bin:/bin"

REPO=$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd) || exit 1
STATE_DIR="${HOME:-/tmp}/.films-autopull"
STATE="$STATE_DIR/last-deployed"
LOG="$STATE_DIR/autopull.log"
mkdir -p "$STATE_DIR"

log() { printf '%s  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >>"$LOG"; }
fail() { log "FAIL: $*"; printf 'films autopull FAILED: %s\nLog: %s\n' "$*" "$LOG" >&2; exit 1; }

FORCE=false
[[ "${1:-}" == "--force" ]] && FORCE=true

# One run at a time.
exec 9>"$STATE_DIR/lock"
flock -n 9 || { log "another run holds the lock; skipped"; exit 0; }

cd "$REPO" || fail "cannot cd to $REPO"
git fetch -q origin main 2>>"$LOG" || fail "git fetch failed"
git merge -q --ff-only origin/main 2>>"$LOG" || fail "main cannot fast-forward (local changes on the server clone?)"

HEAD=$(git rev-parse HEAD)
LAST=$(cat "$STATE" 2>/dev/null || true)
if [[ "$HEAD" == "$LAST" && "$FORCE" != true ]]; then
  log "no change at ${HEAD:0:7}"
  exit 0
fi

OUT=$(bash "$REPO/scripts/cpanel-deploy.sh" 2>&1) || fail "deploy of ${HEAD:0:7} failed: $OUT"
printf '%s\n' "$HEAD" >"$STATE"
log "$OUT"
tail -n 300 "$LOG" >"$LOG.tmp" && mv -f "$LOG.tmp" "$LOG"
