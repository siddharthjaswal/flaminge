#!/usr/bin/env bash
# Builds the last commit and puts it live. Reads DEPLOY_HOST and DEPLOY_ROOT from .deploy.env.
set -euo pipefail
cd "$(dirname "$0")/.."
. ./.deploy.env
# Made once and kept on this machine, next to the server's name. Never commit it.
if [[ -z ${NEXT_SERVER_ACTIONS_ENCRYPTION_KEY:-} ]]; then
  NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=$(openssl rand -base64 32)
  printf 'NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=%s\n' "$NEXT_SERVER_ACTIONS_ENCRYPTION_KEY" >> .deploy.env
  chmod 600 .deploy.env
fi
export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY
TGZ=$(deploy/build.sh .data/releases)
scp -q "$TGZ" "$DEPLOY_HOST:$DEPLOY_ROOT/incoming/"
ssh "$DEPLOY_HOST" bash -s -- "$DEPLOY_ROOT" "$DEPLOY_ROOT/incoming/$(basename "$TGZ")" < deploy/release.sh
rm -f "$TGZ"
