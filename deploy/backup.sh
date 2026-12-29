#!/usr/bin/env bash
# Nightly copy of the database and photos: backup.sh <root>. Keeps 14 days.
# Photos never change once saved, so each day only stores new ones and links to the rest.
set -euo pipefail
umask 077
ROOT=${1:?root folder}
DAYS=14
DEST=$ROOT/shared/backups/nightly
TODAY=$DEST/$(date +%Y-%m-%d)
trap 'echo "[backup] $(date "+%F %T") FAILED on line $LINENO" >&2' ERR

set -a; . "$ROOT/shared/.env"; set +a
mkdir -p "$DEST"; rm -rf "$TODAY.part"; mkdir "$TODAY.part"
pg_dump --no-owner --no-privileges "$DATABASE_URL" | gzip > "$TODAY.part/db.sql.gz"
# pg_dump writes this line last, so without it the copy is cut short.
[[ $(gzip -dc "$TODAY.part/db.sql.gz" | tail -n 5) == *"PostgreSQL database dump complete"* ]]
LAST=$(find "$DEST" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' ! -path "$TODAY" | sort | tail -n 1)
rsync -a ${LAST:+--link-dest="$LAST/photos"} "$PHOTO_DIR/" "$TODAY.part/photos/"
rm -rf "$TODAY"; mv "$TODAY.part" "$TODAY"
find "$DEST" -mindepth 1 -maxdepth 1 -type d -name '20??-??-??' | sort | head -n -"$DAYS" | xargs -r rm -rf
# Each release saves the database first. Those copies must not outlive the nightly ones.
find "$ROOT/shared/backups" -maxdepth 1 -name 'pre-*.sql.gz' -mtime +$((DAYS - 1)) -delete
echo "[backup] $(date "+%F %T") ok: $(find "$TODAY/photos" -type f | wc -l) photo files, $(du -sh "$TODAY/db.sql.gz" | cut -f1) database"
