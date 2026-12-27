#!/usr/bin/env bash
# Isolated E2E runner: ONE fresh disposable API database per spec file.
# Why: the admin OTP limiter is per phone (1 code / 60 s, 5 / 15 min). Sharing one database across specs
# exhausts it. A fresh database also makes every spec independent of run order.
# Usage: scripts/run-e2e-isolated.sh [spec files...]   (default: all tests/e2e/*.spec.ts, sorted)
# Needs: backend dependencies installed and the frontend built and served on TEST_BASE_URL (default :5173).
# Never points at production: the API is started locally with NODE_ENV=test and a mktemp data directory.
set -u
FRONT="$(cd "$(dirname "$0")/.." && pwd)"
BACK="$(cd "$FRONT/../backend" && pwd)"
OUT="${E2E_OUT:-$FRONT/test-results/isolated}"
mkdir -p "$OUT"
rm -f "$OUT/summary.txt"
cd "$FRONT" || exit 2
if [ $# -gt 0 ]; then SPECS=("$@"); else mapfile -t SPECS < <(ls tests/e2e/*.spec.ts | sort); fi
port_open() { (exec 3<>/dev/tcp/127.0.0.1/8000) 2>/dev/null; }
overall=0
for spec in "${SPECS[@]}"; do
  name=$(basename "$spec" .spec.ts)
  for i in $(seq 1 20); do port_open || break; sleep 1; done
  if port_open; then echo "port 8000 is in use by another process; refusing to start $name" | tee -a "$OUT/summary.txt"; exit 2; fi
  DB=$(mktemp -d /tmp/nimkat-e2e-XXXXXX)
  ( cd "$BACK" && NODE_ENV=test NIMKAT_E2E_FIXTURES=1 NIMKAT_DATA_DIR="$DB" PORT=8000 exec node src/server.js > "$OUT/$name.api.log" 2>&1 ) &
  API=$!
  for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:8000/api/teachers && break; sleep 1; done
  PLAYWRIGHT_JSON_OUTPUT_NAME="$OUT/$name.json" NODE_ENV=test NIMKAT_E2E_FIXTURES=1 NIMKAT_DATA_DIR="$DB" \
    timeout 1500 npx playwright test "$spec" --reporter=list,json > "$OUT/$name.log" 2>&1
  rc=$?
  # Keep this spec's Playwright artifacts (error-context.md, traces) before the next spec clears test-results/.
  if [ -d test-results ]; then rm -rf "$OUT/$name-results"; cp -r test-results "$OUT/$name-results"; fi
  kill "$API" 2>/dev/null; wait "$API" 2>/dev/null
  rm -rf "$DB"
  counts=$(jq -r '"expected=\(.stats.expected) unexpected=\(.stats.unexpected) skipped=\(.stats.skipped) flaky=\(.stats.flaky)"' "$OUT/$name.json" 2>/dev/null || echo "no-json")
  echo "$name exit=$rc $counts" | tee -a "$OUT/summary.txt"
  [ $rc -ne 0 ] && overall=1
done
exit $overall
