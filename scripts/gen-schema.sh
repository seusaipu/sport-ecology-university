#!/bin/sh
# Regenerate lib/campus-base.js after changing schema/campus.fbs. Needs flatc 25.9.23 (set FLATC if it is not on PATH).
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
"${FLATC:-flatc}" --ts --gen-object-api -o "$tmp" schema/campus.fbs
npx esbuild "$tmp/campus.ts" --bundle --format=esm --external:flatbuffers --banner:js='// Generated from schema/campus.fbs by scripts/gen-schema.sh. Do not edit.' --outfile=lib/campus-base.js
