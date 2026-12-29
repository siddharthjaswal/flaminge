#!/usr/bin/env bash
# Puts an uploaded build live, on the server: release.sh <root> <release.tgz>
# Goes back to the previous one:              release.sh <root> --rollback
set -euo pipefail
ROOT=${1:?root folder}
ARG=${2:?release.tgz or --rollback}
KEEP=5
log() { echo "[release] $(date +%H:%M:%S) $*"; }
reload() { pm2 startOrReload "$ROOT/current/deploy/ecosystem.config.cjs" --update-env >/dev/null; pm2 save >/dev/null; }
healthy() {
  for _ in $(seq 1 20); do
    curl -fsS -m 3 http://127.0.0.1:3301/api/health >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

if [[ $ARG == --rollback ]]; then
  LIVE=$(readlink -f "$ROOT/current")
  # The one just before the live release, by age.
  PREVIOUS=$(ls -1dt "$ROOT"/releases/release-* | grep -xF -A1 "$LIVE" | sed -n 2p)
  [[ -n $PREVIOUS ]] || { echo "There is no earlier release."; exit 1; }
  ln -sfn "$PREVIOUS" "$ROOT/current"
  reload
  if healthy; then log "back on $(basename "$PREVIOUS")"; exit 0; fi
  ln -sfn "$LIVE" "$ROOT/current"; reload
  log "$(basename "$PREVIOUS") isn't healthy, so $(basename "$LIVE") stays"
  exit 1
fi

[[ -f $ROOT/shared/.env ]] || { echo "Run deploy/init.sh first."; exit 1; }
NAME=$(basename "$ARG" .tgz)
NEW=$ROOT/releases/$NAME
rm -rf "$NEW.part"; mkdir -p "$NEW.part"
tar -C "$NEW.part" --strip-components=1 -xzf "$ARG"
rm -rf "$NEW"; mv "$NEW.part" "$NEW"; touch "$NEW"
log "unpacked $NAME"

(umask 077; set -a; . "$ROOT/shared/.env"; set +a; pg_dump "$DATABASE_URL" | gzip > "$ROOT/shared/backups/pre-$NAME.sql.gz")
(cd "$NEW" && node --env-file="$ROOT/shared/.env" migrate.cjs)

HAD=$(readlink "$ROOT/current" || true)
ln -sfn "$NEW" "$ROOT/current"
reload
if healthy; then
  log "$NAME is live"
  ls -1dt "$ROOT"/releases/release-* | sed "1,${KEEP}d" | xargs -r rm -rf
  ls -1t "$ROOT"/shared/backups/pre-*.sql.gz | sed "1,${KEEP}d" | xargs -r rm -f
  rm -f "$ARG"
  exit 0
fi
log "the health check failed"
pm2 logs flaminge-web --nostream --lines 15 2>/dev/null | tail -n 15 || true
if [[ -n $HAD ]]; then
  ln -sfn "$HAD" "$ROOT/current"; reload; log "put $(basename "$HAD") back"
else
  pm2 delete flaminge-web >/dev/null; pm2 save >/dev/null; rm -f "$ROOT/current"; log "stopped it again"
fi
# A release that never worked must not be offered as a rollback later.
rm -rf "$NEW"
exit 1
