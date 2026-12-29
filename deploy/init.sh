#!/usr/bin/env bash
# First-time folders and settings, as the deploy user: init.sh <root> <app url>
# Makes its own secrets and never prints them. Safe to run again.
set -euo pipefail
umask 077
ROOT=${1:?root folder}
URL=${2:?app url, such as https://flamingle.example.com}

mkdir -p "$ROOT"/{releases,incoming,shared/photos,shared/backups}
ENV=$ROOT/shared/.env
if [[ -f "$ENV" ]]; then
  echo "settings: kept the existing file"
else
  cat > "$ENV" <<SETTINGS
DATABASE_URL=postgres://flaminge:$(openssl rand -hex 24)@127.0.0.1:5432/flaminge
APP_URL=$URL
AUTH_SECRET=$(openssl rand -hex 32)
PHOTO_DIR=$ROOT/shared/photos
GEMINI_API_KEY=
SETTINGS
  echo "settings: created"
fi
