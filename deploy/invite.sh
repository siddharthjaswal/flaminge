#!/usr/bin/env bash
# Who may sign in: invite.sh add someone@gmail.com | remove someone@gmail.com | list
# Works at once, without a new release. Removing someone signs them out but keeps their closet.
set -euo pipefail
cd "$(dirname "$0")/.."
. ./.deploy.env
ACTION=${1:-list} EMAIL=$(printf '%s' "${2:-}" | tr '[:upper:]' '[:lower:]')
[[ $ACTION == list || $EMAIL =~ ^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]+$ ]] || { echo "Use: invite.sh add|remove <email>, or invite.sh list"; exit 1; }
ssh "$DEPLOY_HOST" bash -s -- "$DEPLOY_ROOT/shared/invites.txt" "$ACTION" "$EMAIL" <<'REMOTE'
set -euo pipefail
umask 077
FILE=$1; touch "$FILE"
case $2 in
  add) grep -qxF -- "$3" "$FILE" || echo "$3" >> "$FILE" ;;
  remove) grep -vxF -- "$3" "$FILE" > "$FILE.new" || true; mv "$FILE.new" "$FILE" ;;
esac
echo "Invited: $(grep -c . "$FILE" || true)"; cat "$FILE"
REMOTE
