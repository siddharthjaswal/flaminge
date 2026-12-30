#!/usr/bin/env bash
# Turns on HTTP/2, which fetches a page's files together instead of a few at a time.
#   sudo bash http2.sh        on
#   sudo bash http2.sh off    off again
# On nginx before 1.25 this counts for every site on port 443, not only ours. So each one is visited before and
# after, and if any answers differently, or nginx has a complaint, everything is put back as it was.
set -euo pipefail
WANT=${1:-on}
[[ $WANT == on || $WANT == off ]] || { echo "Say on or off."; exit 1; }
# These can only be changed for a rehearsal: sudo doesn't pass them on.
SITE=${SITE:-/etc/nginx/sites-available/flaminge.conf}
SITES=${SITES:-/etc/nginx/sites-enabled}
NGINX_CMD=${NGINX_CMD:-nginx}
RELOAD=${RELOAD:-systemctl reload nginx}
PORT=${PORT:-443}

[[ $EUID -eq 0 || -n ${REHEARSAL:-} ]] || { echo "Run this with sudo."; exit 1; }
[[ -f $SITE ]] || { echo "Can't find $SITE"; exit 1; }
grep -qE "listen .*$PORT ssl" "$SITE" || { echo "This site has no HTTPS yet, so there's nothing to change."; exit 1; }

NAMES=$(cat "$SITES"/* | sed -nE 's/^[[:space:]]*server_name[[:space:]]+([^;]+);.*/\1/p' | tr -s ' ' '\n' | grep -E '^[a-z0-9.-]+\.[a-z]+$' | sort -u)
OURS=$(sed -nE 's/^[[:space:]]*server_name[[:space:]]+([^; ]+).*/\1/p' "$SITE" | head -n 1)
visit() { curl -sk -m 8 -o /dev/null -w '%{http_code}' --resolve "$1:$PORT:127.0.0.1" "https://$1:$PORT/" || true; }
look() { for name in $NAMES; do echo "$name $(visit "$name")"; done; }
version() { curl -sk -m 8 --http2 -o /dev/null -w '%{http_version}' --resolve "$OURS:$PORT:127.0.0.1" "https://$OURS:$PORT/" || true; }

BEFORE=$(look)
echo "Before:"; echo "$BEFORE" | sed 's/^/  /'

OLD=$(mktemp); cp "$SITE" "$OLD"
undo() { cat "$OLD" > "$SITE"; $NGINX_CMD -t 2>/dev/null && $RELOAD; echo "$1 Everything is back as it was."; exit 1; }

sed -i -E "s/^([[:space:]]*listen [^;]*$PORT ssl) http2/\1/" "$SITE"
[[ $WANT == off ]] || sed -i -E "s/^([[:space:]]*listen [^;]*$PORT ssl)/\1 http2/" "$SITE"
$NGINX_CMD -t || undo "nginx didn't accept the change."
$RELOAD || undo "nginx didn't reload."
sleep 2

AFTER=$(look)
# Something may just have been slow, so look twice before calling it broken.
[[ $AFTER == "$BEFORE" ]] || { sleep 5; AFTER=$(look); }
if [[ $AFTER != "$BEFORE" ]]; then diff <(echo "$BEFORE") <(echo "$AFTER") || true; undo "A site answers differently now."; fi
GOT=$(version)
[[ $WANT == off || $GOT == 2 ]] || undo "HTTP/2 still isn't on."
rm -f "$OLD"
echo "After: all the same. $OURS now speaks HTTP/$GOT."
