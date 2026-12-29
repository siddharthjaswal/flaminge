#!/usr/bin/env bash
# Builds the last commit and puts it live. Reads DEPLOY_HOST and DEPLOY_ROOT from .deploy.env.
set -euo pipefail
cd "$(dirname "$0")/.."
. ./.deploy.env
TGZ=$(deploy/build.sh .data/releases)
scp -q "$TGZ" "$DEPLOY_HOST:$DEPLOY_ROOT/incoming/"
ssh "$DEPLOY_HOST" bash -s -- "$DEPLOY_ROOT" "$DEPLOY_ROOT/incoming/$(basename "$TGZ")" < deploy/release.sh
rm -f "$TGZ"
