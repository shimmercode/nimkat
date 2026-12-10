#!/usr/bin/env bash
# ============================================================================
# render-deploy-main.sh — Settings audit + pinned deploy for the MAIN
# production Render service (nimkat-frontend.onrender.com).
#
# SAFETY (mission rules):
#   - Discovers the ONE service whose public URL is nimkat-frontend.onrender.com
#     and touches ONLY that service id. Aborts if discovery is ambiguous.
#   - NEVER creates/deletes services, NEVER changes settings/env/secrets,
#     NEVER touches nimkat-staging or any other service.
#   - DEPLOY GATE: if the service has NO persistent disk, the SQLite database
#     lives on Render's ephemeral filesystem → a deploy can wipe user data.
#     In that case the script ABORTS unless NIMKAT_ALLOW_EPHEMERAL_DB=1 is
#     explicitly set by the owner (mission item 10: data-loss risk = stop).
#   - Rollback: Render keeps every previous deploy — dashboard "Rollback" or
#     re-deploying the previous SHA restores the old build. This script never
#     deletes deploy history.
#
# KEY HYGIENE: RENDER_API_KEY from env ONLY → 0600 temp file → curl -H @file
# (never argv). Error bodies pass the redactor. Temp files cleaned on exit.
#
# Modes:
#   --settings   read-only report: branch, autoDeploy, disk, last deploy,
#                build/start cmds, env (names + allowlisted values only)
#   --deploy     settings first, then pinned deploy of PINNED_COMMIT + poll
#                + health + smoke (verifies m35 marker: blog .webp)
#   --dry-run    print the plan, no key, no network
#
# Network: must run where api.render.com AND *.onrender.com are reachable
#   (the agent sandbox egress-blocks Render — curl exit 35).
#
# Usage:
#   export RENDER_API_KEY=...            # env ONLY; never a CLI arg
#   ./render-deploy-main.sh --settings   # phase 1: paste output to the agent
#   ./render-deploy-main.sh --deploy     # phase 2: after agent's go
#
# Optional overrides (env):
#   NIMKAT_MAIN_COMMIT      default 3fb4fe546b39348323c8ac93a786f92b5c48d2f4
#   NIMKAT_MAIN_URL_MATCH   default nimkat-frontend.onrender.com
#   NIMKAT_RENDER_API_BASE  default https://api.render.com/v1
#   MAX_DEPLOY_WAIT_SEC     default 1800
# ============================================================================
set -euo pipefail

PINNED_COMMIT="${NIMKAT_MAIN_COMMIT:-3fb4fe546b39348323c8ac93a786f92b5c48d2f4}"
URL_MATCH="${NIMKAT_MAIN_URL_MATCH:-nimkat-frontend.onrender.com}"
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
  [ -n "${RENDER_API_KEY:-}" ] || die "RENDER_API_KEY is not set. Export it in your shell (do NOT pass it as a CLI argument — it would leak into logs)."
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
rapi(){
  local out code
  out=$(rapi_soft "$@") || die "network error calling $2 (exit35-style firewall block?)"
  code=$(cat "$CODEF" 2>/dev/null || echo 000)
  if [ "$code" -lt 200 ] || [ "$code" -ge 300 ]; then
    printf '%s' "$out" | redact >&2
    die "API $1 $2 → HTTP $code"
  fi
  printf '%s' "$out"
}

# ------------------------------------------------- discover THE main service
SERVICE_ID=""
discover(){
  say "discovering service by URL match: $URL_MATCH"
  local list
  list=$(rapi GET "/services")
  SERVICE_ID=$(printf '%s' "$list" | jq -r --arg m "$URL_MATCH" '
    [ .services[]? | (.service // .) |
      select( ((.serviceDetails.defaultUrl // .defaultUrl // "") | contains($m))
           or ((.name // "") | contains("nimkat-frontend")) ) |
      .id ] | unique | .[0] // empty')
  local n
  n=$(printf '%s' "$list" | jq -r --arg m "$URL_MATCH" '
    [ .services[]? | (.service // .) |
      select( ((.serviceDetails.defaultUrl // .defaultUrl // "") | contains($m))
           or ((.name // "") | contains("nimkat-frontend")) ) ] | length')
  [ "$n" = "1" ] || die "discovery matched $n services (expected exactly 1) — aborting without any change"
  say "found service id: $SERVICE_ID"
}

# ------------------------------------------------------ filtered settings view
print_settings(){
  say "GET /services/$SERVICE_ID (read-only)"
  local svc
  svc=$(rapi GET "/services/$SERVICE_ID")
  printf '%s' "$svc" | jq -r '
    (.service // .) as $s |
    "=== MAIN service settings ===\n" +
    "name:        \($s.name // "n/a")\n" +
    "id:          \($s.id // "n/a")\n" +
    "url:         \($s.serviceDetails.defaultUrl // $s.defaultUrl // "n/a")\n" +
    "repo:        \($s.repo // "n/a")\n" +
    "branch:      \($s.branch // "n/a")\n" +
    "autoDeploy:  \($s.autoDeploy // $s.serviceDetails.autoDeploy // "unknown")\n" +
    "buildCmd:    \($s.buildCommand // $s.serviceDetails.buildCommand // "n/a")\n" +
    "startCmd:    \($s.startCommand // $s.serviceDetails.startCommand // "n/a")\n" +
    "healthPath:  \($s.healthCheckPath // $s.serviceDetails.healthCheckPath // "n/a")\n" +
    "=== Disk (data-loss gate) ===\n" +
    ( ($s.disk // $s.serviceDetails.disk // ($s.serviceDetails.disks // [])[0] // empty) as $d
      | if $d == null or $d == "" then "disk: NONE DETECTED — filesystem is EPHEMERAL; SQLite DB may reset on deploy"
        else "disk: \($d | tostring)" end ) + "\n" +
    "=== Env vars (names + allowlisted values) ==="'
  printf '%s' "$svc" | jq -r '
    (.service // .) as $s |
    ($s.envVars // $s.serviceDetails.envVars // [])[] |
    "\(.key)=\(if (.key|test("^(NODE_ENV|TRUST_PROXY|BACKEND_INTERNAL_PORT|PORT|RENDER|COOKIE_SECURE|COOKIE_SAME_SITE|COOKIE_PARTITIONED|NIMKAT_OTP_IP_LIMIT|NIMKAT_OTP_EMAIL_PER_10M|NIMKAT_MAX_BODY|NIMKAT_RATE_LIMIT|NIMKAT_RATE_WINDOW_MS|NIMKAT_DATA_RETENTION_ENABLED|NIMKAT_DATA_DIR|NIMKAT_STRICT_PRODUCTION|NIMKAT_E2E_MODE|API_INTERNAL_URL|NEXT_PUBLIC_API_URL)$")) then (.value // "") else "<hidden>" end)"
  ' | sort
  say "GET /services/$SERVICE_ID/deploys?limit=1 (last deploy)"
  rapi GET "/services/$SERVICE_ID/deploys?limit=1" | jq -r '
    (.deploys // []) | (.[0] // empty) as $d |
    if $d == null then "last deploy: none found"
    else "last deploy: id=\($d.id // "?") status=\($d.status // "?") commit=\($d.commit // $d.gitCommit // $d.sha // "?") created=\($d.createdAt // "?") finished=\($d.finishedAt // "-")" end' \
    || say "(deploy history not readable)"
}

# --------------------------------------------------------------------- deploy
do_deploy(){
  # ---- data-loss gate (mission items 5 & 10) ----
  local svc disk
  svc=$(rapi GET "/services/$SERVICE_ID")
  disk=$(printf '%s' "$svc" | jq -r '(.service // .) as $s | ($s.disk // $s.serviceDetails.disk // ($s.serviceDetails.disks // [])[0] // empty)')
  if [ -z "$disk" ] || [ "$disk" = "null" ]; then
    if [ "${NIMKAT_ALLOW_EPHEMERAL_DB:-0}" != "1" ]; then
      say "WARNING: no persistent disk detected on $SERVICE_ID."
      say "WARNING: the embedded SQLite DB lives on the ephemeral filesystem —"
      say "WARNING: a deploy MAY RESET DATABASE DATA (mission item 10: STOP on data-loss risk)."
      say "To proceed anyway (e.g. you verified data is seed-only or disk exists in dashboard):"
      say "  NIMKAT_ALLOW_EPHEMERAL_DB=1 $0 --deploy"
      die "deploy blocked by data-loss gate"
    fi
    say "NIMKAT_ALLOW_EPHEMERAL_DB=1 set — owner accepted ephemeral-DB risk. Continuing."
  else
    say "persistent disk present — DB survives deploys ✓"
  fi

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
  say "deploy LIVE ✓ — health + smoke"
  local base="https://$URL_MATCH" i h
  for i in $(seq 1 12); do
    if h=$(curl -sS -m 20 "$base/api/health" 2>/dev/null); then
      printf '%s\n' "$h"
      if printf '%s' "$h" | jq -e '.ok == true' >/dev/null 2>&1; then
        say "HEALTH OK ✓"
        break
      fi
    fi
    say "health not ready yet (attempt $i)"; sleep "$HEALTH_WAIT_SEC"
    [ "$i" = 12 ] && die "health check never returned ok=true"
  done
  # m35 marker: blog covers must now be .webp
  local blog
  blog=$(curl -sS -m 30 "$base/blog" 2>/dev/null || true)
  if printf '%s' "$blog" | grep -q "images/blog/[a-z]*\.webp"; then
    say "SMOKE OK ✓ — m35 marker found (blog covers = .webp) → $PINNED_COMMIT is serving"
  else
    die "smoke FAILED: blog .webp marker NOT found — deployed build may not be m35"
  fi
  say "DONE — $PINNED_COMMIT is live on $base"
}

case "$MODE" in
  dry-run)
    say "DRY_RUN — no key, no network"
    echo "discover: GET $API/services → match URL '$URL_MATCH' (exactly 1, else abort)"
    echo "settings: GET /services/:id (filtered) + GET /services/:id/deploys?limit=1"
    echo "deploy:   POST /services/:id/deploys {\"git_commit\":\"$PINNED_COMMIT\"}"
    echo "gate:     abort if no disk unless NIMKAT_ALLOW_EPHEMERAL_DB=1"
    echo "smoke:    https://$URL_MATCH/api/health + /blog .webp marker"
    ;;
  settings)
    need_key; discover; print_settings ;;
  deploy)
    need_key; discover; print_settings; echo; do_deploy ;;
  all)
    need_key; discover; print_settings; echo; do_deploy ;;
esac
