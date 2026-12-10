#!/usr/bin/env bash
# ============================================================================
# render-deploy-staging.sh — Settings audit + pinned deploy for the EXISTING
# Render Staging service. Sibling of render-create-staging.sh (which is
# CREATE-ONLY and aborts when the service already exists).
#
# SAFETY: touches ONLY service srv-dcatqpm7bikc73doka5g (nimkat-staging).
#   - Never creates / deletes / suspends any service.
#   - Never modifies service settings or env vars (read-only in --settings;
#     deploy-only in --deploy).
#   - Production (nimkat.ir / any other service) is never referenced.
#
# Modes:
#   --settings   GET the service → print a SAFETY-FILTERED settings report
#                (env: ALL key names, values only for a non-sensitive
#                allowlist: cookie/session/build flags; everything else hidden)
#   --deploy     POST a pinned deploy of PINNED_COMMIT, poll until terminal
#                state, then health-check https://nimkat-staging.onrender.com
#   (default)    --settings first, then --deploy
#
# KEY HYGIENE (same F1/F1b/F3 hardening as render-create-staging.sh):
#   RENDER_API_KEY is read from env ONLY, written to a 0600 temp file and
#   handed to curl via `-H @file` (never in argv / process list); printed API
#   error bodies pass a redactor; temp files removed on every exit path.
#
# Network: must run where api.render.com AND *.onrender.com are reachable.
#   (The agent sandbox egress-blocks Render — verified curl exit 35 — so this
#    script is executed by the owner, not from the sandbox.)
#
# Usage:
#   export RENDER_API_KEY=...        # env ONLY; never a CLI arg; never echoed
#   ./render-deploy-staging.sh --settings
#   ./render-deploy-staging.sh --deploy
#   ./render-deploy-staging.sh       # both
#
# Optional overrides (env):
#   NIMKAT_STAGING_COMMIT   default 3fb4fe546b39348323c8ac93a786f92b5c48d2f4
#   NIMKAT_RENDER_API_BASE  default https://api.render.com/v1
#   NIMKAT_STAGING_URL      default https://nimkat-staging.onrender.com
#   MAX_DEPLOY_WAIT_SEC     default 1800
# ============================================================================
set -euo pipefail

SERVICE_ID="srv-dcatqpm7bikc73doka5g"
SERVICE_NAME="nimkat-staging"
REPO="shimmercode/nimkat"
BRANCH="arena/a0252607-nimkat"
PINNED_COMMIT="${NIMKAT_STAGING_COMMIT:-3fb4fe546b39348323c8ac93a786f92b5c48d2f4}"
STAGING_URL="${NIMKAT_STAGING_URL:-https://nimkat-staging.onrender.com}"
API="${NIMKAT_RENDER_API_BASE:-https://api.render.com/v1}"
MAX_DEPLOY_WAIT_SEC="${MAX_DEPLOY_WAIT_SEC:-1800}"
HEALTH_WAIT_SEC="${NIMKAT_HEALTH_WAIT_SEC:-15}"

MODE="all"
[ "${1:-}" = "--settings" ] && MODE="settings"
[ "${1:-}" = "--deploy" ] && MODE="deploy"
[ "${1:-}" = "--dry-run" ] && MODE="dry-run"

say(){ printf '[%s] %s\n' "$(date -u '+%H:%M:%SZ')" "$*" >&2; }
die(){ say "FATAL: $*"; exit 1; }

command -v curl >/dev/null || die "curl is required"
command -v jq   >/dev/null || die "jq is required"

# ---------------------------------------------------------------- secret hygiene
AUTHF=""; CODEF=""
need_key(){
  if [ -z "${RENDER_API_KEY:-}" ]; then
    die "RENDER_API_KEY is not set. Export it in your shell (do NOT pass it as a CLI argument — it would leak into logs)."
  fi
  AUTHF=$(mktemp); chmod 600 "$AUTHF"
  CODEF=$(mktemp); chmod 600 "$CODEF"
  printf 'Authorization: Bearer %s' "$RENDER_API_KEY" > "$AUTHF"   # no trailing newline
  trap 'rm -f "$AUTHF" "$CODEF"' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
}
redact(){ sed -E 's/rnd_[A-Za-z0-9_.-]+/rnd_…REDACTED/g; s/(Bearer +)[^[:space:]]+/\1…REDACTED/g; s/(RENDER_API_KEY[=:])[^[:space:]]+/\1…REDACTED/g'; }

rapi_soft(){ # <METHOD> <path> [json-body] → body to stdout, HTTP code into $CODEF
  local m="$1" p="$2" body="${3:-}" out
  if [ -n "$body" ]; then
    out=$(curl -sS -m 90 -X "$m" -H @"$AUTHF" -H 'content-type: application/json' \
      -H 'accept: application/json' -w $'\n%{http_code}' -d "$body" "$API$p") \
      || { printf '000' > "$CODEF"; echo ""; return 1; }
  else
    out=$(curl -sS -m 90 -X "$m" -H @"$AUTHF" -H 'accept: application/json' \
      -w $'\n%{http_code}' "$API$p") \
      || { printf '000' > "$CODEF"; echo ""; return 1; }
  fi
  printf '%s' "$out" | tail -n1 > "$CODEF"
  printf '%s' "$out" | sed '$d'
}
rapi(){ # dies on network/HTTP error
  local out code
  out=$(rapi_soft "$@") || die "network error calling $2 (exit35-style firewall block?)"
  code=$(cat "$CODEF" 2>/dev/null || echo 000)
  if [ "$code" -lt 200 ] || [ "$code" -ge 300 ]; then
    printf '%s' "$out" | redact >&2
    die "API $1 $2 → HTTP $code"
  fi
  printf '%s' "$out"
}

# ------------------------------------------------------- settings report (safe)
env_value_allowed(){ # only non-sensitive operational flags are printed
  case "$1" in
    NODE_ENV|TRUST_PROXY|BACKEND_INTERNAL_PORT|PORT| \
    COOKIE_SECURE|COOKIE_SAME_SITE|COOKIE_PARTITIONED| \
    NIMKAT_OTP_IP_LIMIT|NIMKAT_OTP_EMAIL_PER_10M| \
    NIMKAT_MAX_BODY|NIMKAT_RATE_LIMIT|NIMKAT_RATE_WINDOW_MS| \
    NIMKAT_DATA_RETENTION_ENABLED|NIMKAT_E2E_MODE) return 0 ;;
    *) return 1 ;;
  esac
}

print_settings(){
  say "GET /services/$SERVICE_ID (read-only)"
  local svc
  svc=$(rapi GET "/services/$SERVICE_ID")
  printf '%s' "$svc" | jq -r --arg repo "$REPO" --arg branch "$BRANCH" '
    (.service // .) as $s |
    "=== Service settings (values filtered) ===\n" +
    "name:        \($s.name // "n/a")\n" +
    "id:          \($s.id // "n/a")\n" +
    "url:         \($s.serviceDetails.defaultUrl // $s.defaultUrl // "n/a")\n" +
    "repo:        \($s.repo // "n/a")   (expected: \($repo))\n" +
    "branch:      \($s.branch // "n/a")   (expected: \($branch))\n" +
    "autoDeploy:  \($s.autoDeploy // $s.serviceDetails.autoDeploy // "unknown")\n" +
    "buildCmd:    \($s.buildCommand // $s.serviceDetails.buildCommand // "n/a")\n" +
    "startCmd:    \($s.startCommand // $s.serviceDetails.startCommand // "n/a")\n" +
    "envPrefix:   \($s.serviceDetails.envPrefix // "n/a")\n" +
    "=== Env vars (names + allowlisted values) ==="
  '
  printf '%s' "$svc" | jq -r '
    (.service // .) as $s |
    ($s.envVars // $s.serviceDetails.envVars // [])[] |
    "\(.key)=\(if (.key|test("^(NODE_ENV|TRUST_PROXY|BACKEND_INTERNAL_PORT|PORT|COOKIE_SECURE|COOKIE_SAME_SITE|COOKIE_PARTITIONED|NIMKAT_OTP_IP_LIMIT|NIMKAT_OTP_EMAIL_PER_10M|NIMKAT_MAX_BODY|NIMKAT_RATE_LIMIT|NIMKAT_RATE_WINDOW_MS|NIMKAT_DATA_RETENTION_ENABLED|NIMKAT_E2E_MODE)$")) then (.value // "") else "<hidden>" end)"
  ' | sort
}

# --------------------------------------------------------------------- deploy
do_deploy(){
  say "POST /services/$SERVICE_ID/deploys  git_commit=$PINNED_COMMIT"
  local resp deploy_id status waited=0
  resp=$(rapi POST "/services/$SERVICE_ID/deploys" "$(jq -cn --arg c "$PINNED_COMMIT" '{git_commit:$c}')")
  deploy_id=$(printf '%s' "$resp" | jq -r '(.deploy // .).id // empty')
  [ -n "$deploy_id" ] || { printf '%s' "$resp" | redact >&2; die "no deploy id in response"; }
  say "deploy id: $deploy_id — polling (max ${MAX_DEPLOY_WAIT_SEC}s)…"
  while :; do
    sleep "$HEALTH_WAIT_SEC"; waited=$((waited + HEALTH_WAIT_SEC))
    status=$(rapi GET "/services/$SERVICE_ID/deploys/$deploy_id" | jq -r '(.deploy // .).status // "unknown"')
    say "status=$status (${waited}s)"
    case "$status" in
      live) break ;;
      failed|canceled) die "deploy ended: $status" ;;
    esac
    [ "$waited" -ge "$MAX_DEPLOY_WAIT_SEC" ] && die "deploy wait timeout (${waited}s), last status=$status"
  done
  say "deploy LIVE ✓ — health check"
  local i h
  for i in $(seq 1 12); do
    if h=$(curl -sS -m 20 "$STAGING_URL/api/health" 2>/dev/null); then
      printf '%s\n' "$h"
      printf '%s' "$h" | jq -e '.ok == true' >/dev/null \
        && { say "HEALTH OK ✓ — deploy of $PINNED_COMMIT is serving"; return 0; } \
        || say "health body not ok yet (attempt $i)"
    else
      say "health unreachable yet (attempt $i)"
    fi
    sleep "$HEALTH_WAIT_SEC"
  done
  die "health check never returned ok=true"
}

case "$MODE" in
  dry-run)
    say "DRY_RUN — no key, no network"
    echo "service:  $SERVICE_NAME ($SERVICE_ID)"
    echo "repo:     $REPO @ $BRANCH"
    echo "commit:   $PINNED_COMMIT"
    echo "settings: GET $API/services/$SERVICE_ID (filtered report)"
    echo "deploy:   POST $API/services/$SERVICE_ID/deploys {\"git_commit\":\"$PINNED_COMMIT\"}"
    echo "health:   $STAGING_URL/api/health"
    ;;
  settings)
    need_key; print_settings ;;
  deploy)
    need_key; do_deploy ;;
  all)
    need_key; print_settings; echo; do_deploy ;;
esac
