#!/usr/bin/env bash
# Builds the last commit for a 64-bit Linux server, inside Docker: build.sh <output folder>
# Prints the path of the finished release.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=$(mkdir -p "${1:?output folder}" && cd "$1" && pwd)
# Buttons on a page from an earlier release only work in this one if both were built with the same key.
export NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=${NEXT_SERVER_ACTIONS_ENCRYPTION_KEY:-}
SHA=$(git rev-parse --short=12 HEAD)
[[ -z $(git status --porcelain --untracked-files=no) ]] || { echo "Commit your changes first." >&2; exit 1; }
git archive HEAD | docker run --rm -i --platform linux/amd64 -e NEXT_SERVER_ACTIONS_ENCRYPTION_KEY -v "$OUT:/out" -v flaminge-pnpm:/pnpm node:24-bookworm-slim bash -euc '
  mkdir /app && cd /app && tar x
  corepack enable && export COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
  pnpm install --frozen-lockfile --store-dir /pnpm
  STANDALONE=1 RELEASE_VERSION='"$SHA"' pnpm build
  R=/tmp/release-'"$SHA"' && mkdir $R
  cp -a .next/standalone $R/web && cp -a .next/static $R/web/.next/static && cp -a public $R/web/public
  pnpm exec esbuild scripts/migrate.mjs --bundle --platform=node --external:pg-native --outfile=$R/migrate.cjs --log-level=warning
  cp -a drizzle deploy $R/ && echo '"$SHA"' > $R/VERSION
  tar -C /tmp -czf /out/release-'"$SHA"'.tgz release-'"$SHA"'
' >&2
echo "$OUT/release-$SHA.tgz"
