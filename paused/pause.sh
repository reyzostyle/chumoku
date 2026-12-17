#!/bin/sh
# Puts the paused page on chumoku.co, in the same Vercel project as the site.
set -e
root=$(cd "$(dirname "$0")/.." && pwd)
get() { python3 -c "import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]])" "$root/.vercel/project.json" "$1"; }
VERCEL_PROJECT_ID=$(get projectId) VERCEL_ORG_ID=$(get orgId) npx vercel deploy "$root/paused" --prod --yes
