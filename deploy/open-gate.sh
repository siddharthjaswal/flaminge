#!/usr/bin/env bash
# Lets everyone in by removing the beta password: sudo bash open-gate.sh
set -euo pipefail
SITE=/etc/nginx/sites-available/flaminge.conf
[[ $EUID -eq 0 ]] || { echo "Run this with sudo."; exit 1; }
cp "$SITE" "$SITE.bak"
sed -i -E '/auth_basic "Flamingle beta";|auth_basic_user_file/d' "$SITE"
nginx -t || { mv "$SITE.bak" "$SITE"; echo "nginx rejected the change, so it was undone."; exit 1; }
systemctl reload nginx
rm -f "$SITE.bak"
echo "Flamingle is open to everyone."
