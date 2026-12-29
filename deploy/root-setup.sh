#!/usr/bin/env bash
# One-time admin setup for this app only. Safe to run again.
#   sudo bash root-setup.sh ip                      opens it at http://<server address>:3300
#   sudo bash root-setup.sh flamingle.example.com   opens it at a domain, with HTTPS
set -euo pipefail
HOST=${1:?ip, or a web address such as flamingle.example.com}
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ENV=$HERE/.env
SITE=/etc/nginx/sites-available/flaminge.conf
GATE=/etc/nginx/.htpasswd-flaminge
PORT=3300

[[ $EUID -eq 0 ]] || { echo "Run this with sudo."; exit 1; }
[[ $HOST =~ ^[a-z0-9.-]+$ ]] || { echo "That doesn't look like a web address: $HOST"; exit 1; }
[[ -f $ENV && -f $HERE/nginx.conf ]] || { echo "Run deploy/init.sh first."; exit 1; }

# 1. Database. The password goes in through a pipe, so it never shows up in the process list.
DBPASS=$(sed -nE 's|^DATABASE_URL=postgres://flaminge:([0-9a-f]+)@.*|\1|p' "$ENV")
[[ -n $DBPASS ]] || { echo "No database password in $ENV"; exit 1; }
as_postgres() { (cd / && sudo -u postgres psql -v ON_ERROR_STOP=1 -qtA "$@"); }
[[ $(as_postgres -c "select 1 from pg_roles where rolname='flaminge'") == 1 ]] \
  || printf "create role flaminge login password '%s';\n" "$DBPASS" | as_postgres
[[ $(as_postgres -c "select 1 from pg_database where datname='flaminge'") == 1 ]] \
  || as_postgres -c "create database flaminge owner flaminge"
as_postgres -c "revoke all on database flaminge from public"
echo "database: ok"

MINE=$(ip -4 route get 1.1.1.1 | sed -nE 's/.* src ([0-9.]+).*/\1/p')
if [[ $HOST == ip ]]; then
  HOST=$MINE LISTEN="listen $PORT;" URL=http://$MINE:$PORT
else
  LISTEN="listen 80; listen [::]:80;" URL=https://$HOST
  # 2. A domain has to point here before anything goes public.
  if ! getent ahostsv4 "$HOST" | awk '{print $1}' | grep -qx "$MINE"; then
    echo
    echo "$HOST doesn't point to this server yet. Add an A record for it with the value $MINE,"
    echo "wait a few minutes, then run this again. The database part is done."
    exit 2
  fi
fi

# 3. Beta password. Typed here, stored only as a hash.
if [[ ! -s $GATE ]]; then
  while :; do
    read -rsp "Choose a password for the beta (username is 'beta'): " ONE </dev/tty; echo
    read -rsp "Type it again: " TWO </dev/tty; echo
    [[ -n $ONE && $ONE == "$TWO" ]] && break
    echo "Those didn't match. Try again."
  done
  (umask 027; printf 'beta:%s\n' "$(printf '%s' "$ONE" | openssl passwd -apr1 -stdin)" > "$GATE")
  chown root:www-data "$GATE"
fi
echo "beta password: ok"

# 4. nginx. If the test fails, put things back so the other sites are never affected.
OLD=$(mktemp); [[ -f $SITE ]] && cp "$SITE" "$OLD"
sed -e "s/__HOST__/$HOST/" -e "s/__LISTEN__/$LISTEN/" "$HERE/nginx.conf" > "$SITE"
ln -sfn "$SITE" /etc/nginx/sites-enabled/flaminge.conf
if ! nginx -t; then
  if [[ -s $OLD ]]; then cp "$OLD" "$SITE"; else rm -f /etc/nginx/sites-enabled/flaminge.conf "$SITE"; fi
  echo "nginx rejected the new site, so it was undone. Nothing else changed."
  exit 1
fi
rm -f "$OLD"
systemctl reload nginx
echo "nginx: ok"

# 5. The way in: one firewall port for the plain address, or a certificate for a domain.
if [[ $URL == http://* ]]; then
  ufw allow "$PORT/tcp" comment 'Flamingle beta' >/dev/null
  echo "firewall: port $PORT is open"
else
  certbot --nginx --redirect --non-interactive --agree-tos -d "$HOST"
  ufw delete allow "$PORT/tcp" >/dev/null 2>&1 || true
fi

# 6. Start the app, as the user who owns the files. Everything from here on runs without admin rights.
sed -i -E "s|^APP_URL=.*|APP_URL=$URL|" "$ENV"
ROOT=$(dirname "$HERE")
OWNER=$(stat -c %U "$ROOT")
UPLOAD=$(ls -1t "$ROOT"/incoming/release-*.tgz 2>/dev/null | head -n 1 || true)
if [[ -n $UPLOAD ]]; then
  sudo -iu "$OWNER" bash "$HERE/release.sh" "$ROOT" "$UPLOAD"
elif [[ -e $ROOT/current ]]; then
  sudo -iu "$OWNER" pm2 startOrReload "$ROOT/current/deploy/ecosystem.config.cjs" --update-env >/dev/null
fi
echo
echo "All done: $URL"
