#!/usr/bin/env bash
# ============================================================================
# render-create-staging.sh — Nimkat Staging bootstrap on Render (Free tier)
#
# Implements STAGING-DEPLOY-PLAN.md §3.ب VERBATIM.
#
# CREATE-ONLY SAFETY: this script never modifies, replaces, suspends or
# deletes ANY existing Render service. It only (a) reads the service list for
# the audit evidence, (b) creates one NEW service named "nimkat-staging",
# (c) mutates env/deploys of THAT ONE new service. If a service with the same
# name already exists → hard abort (owner step 1: nothing existing is
# replaced). The Demo service `nimkat-backend` is never touched.
#
# Requirements: bash, curl, jq.   Network: must run where api.render.com AND
# the staging *.onrender.com domain are reachable — NOT from the agent
# sandbox (its egress allowlist blocks Render: verified curl exit 35).
#
# Usage:
#   export RENDER_API_KEY=...             # env ONLY; never a CLI arg; never echoed
#   ./render-create-staging.sh --dry-run  # print exact payloads + plan, no network
#   ./render-create-staging.sh            # full: create → env(domain) → pinned
#                                         # deploy → wait → health → smoke → battery
#
# Optional overrides (env):
#   NIMKAT_STAGING_COMMIT   default 56ac3d8258b42a9b25026568df8a7e644fc35c7d
#                           (owner-approved security-audit commit for staging)
#   RENDER_OWNER_ID         default: first workspace from GET /v1/owners
#   MAX_DEPLOY_WAIT_SEC     default 3600
# ============================================================================
set -euo pipefail

SERVICE_NAME="nimkat-staging"
DEMO_SERVICE_HINT="nimkat-backend"          # read-only reference — never touched
REPO="shimmercode/nimkat"
BRANCH="arena/a0252607-nimkat"
PINNED_COMMIT="${NIMKAT_STAGING_COMMIT:-56ac3d8258b42a9b25026568df8a7e644fc35c7d}"
ROOT_DIR="frontend"
BUILD_CMD="npm ci --ignore-scripts && npm run build"
START_CMD="npm start"
MAX_DEPLOY_WAIT_SEC="${MAX_DEPLOY_WAIT_SEC:-3600}"
DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

say(){ printf '[%s] %s\n' "$(date -u '+%H:%M:%SZ')" "$*" >&2; }
die(){ say "FATAL: $*"; exit 1; }

command -v curl >/dev/null || die "curl is required"
command -v jq    >/dev/null || die "jq is required (apt install jq / brew install jq)"

# ---------------------------------------------------------------------------
# Secret hygiene: the API key is read from the environment only, is never
# placed in a URL or command line, and any API error body is passed through
# a redactor that masks Render token shapes before printing.
# (Required only for a real run; --dry-run needs no key and no network.)
# ---------------------------------------------------------------------------
if [ "$DRY_RUN" = "0" ] && [ -z "${RENDER_API_KEY:-}" ]; then
  die "RENDER_API_KEY is not set. Export it in your shell (do NOT pass it as a CLI argument — it would leak into logs)."
fi
redact(){ sed -E 's/(rnd_[A-Za-z0-9]{4})[A-Za-z0-9]+/\1…REDACTED/g; s/(Bearer +)[A-Za-z0-9_-]+/\1…REDACTED/g'; }

API="https://api.render.com/v1"
RAPI_CODE=""
rapi_soft(){ # rapi_soft <METHOD> <path> [json-body] → body on stdout, code in RAPI_CODE
  local m="$1" p="$2" body="${3:-}" out
  if [ -n "$body" ]; then
    out=$(curl -sS -m 90 -X "$m" \
      -H "Authorization: Bearer $RENDER_API_KEY" \
      -H 'content-type: application/json' -H 'accept: application/json' \
      -w $'\n%{http_code}' -d "$body" "$API$p") || { RAPI_CODE="000"; echo ""; return 1; }
  else
    out=$(curl -sS -m 90 -X "$m" \
      -H "Authorization: Bearer $RENDER_API_KEY" \
      -H 'accept: application/json' \
      -w $'\n%{http_code}' "$API$p") || { RAPI_CODE="000"; echo ""; return 1; }
  fi
  RAPI_CODE=$(printf '%s' "$out" | tail -n1)
  printf '%s' "$out" | sed '$d'
}
rapi(){ # rapi <METHOD> <path> [json-body] — dies on HTTP error
  local out
  out=$(rapi_soft "$@") || die "network error calling $2 (exit 35-style firewall block?)"
  if [ "$RAPI_CODE" -lt 200 ] || [ "$RAPI_CODE" -ge 300 ]; then
    printf '%s' "$out" | redact >&2
    die "API $1 $2 → HTTP $RAPI_CODE"
  fi
  printf '%s' "$out"
}

# ---------------------------------------------------------------------------
# Payloads (built with jq — never interpolated into shell strings)
# ---------------------------------------------------------------------------
ENV_FIXED=$(jq -cn '[
  {key:"NODE_ENV",             value:"development"},
  {key:"BACKEND_INTERNAL_PORT",value:"8000"},
  {key:"TRUST_PROXY",          value:"1"},
  {key:"COOKIE_SECURE",        value:"true"},
  {key:"COOKIE_SAME_SITE",     value:"none"},
  {key:"COOKIE_PARTITIONED",   value:"true"},
  {key:"NIMKAT_OTP_IP_LIMIT",  value:"500"}
]')
# §3.ب — no SMS/PSP/ClamAV/SMTP vars (real external services forbidden), no
# NIMKAT_SECRET/SETTINGS_KEY required on the development profile, no Disk.

create_body(){ # $1 = include healthCheckPath? ("1"|"0")
  if [ "$1" = "1" ]; then
    jq -n --arg owner "$OWNER_ID" --arg repo "$REPO" --arg branch "$BRANCH" \
      --arg root "$ROOT_DIR" --arg build "$BUILD_CMD" --arg start "$START_CMD" \
      --argjson env "$ENV_FIXED" '{
        type:"web_service", name:"nimkat-staging", ownerId:$owner,
        repo:$repo, branch:$branch, autoDeploy:"no", rootDir:$root,
        buildCommand:$build, startCommand:$start, instanceType:"free",
        healthCheckPath:"/", envVars:$env }'
  else
    jq -n --arg owner "$OWNER_ID" --arg repo "$REPO" --arg branch "$BRANCH" \
      --arg root "$ROOT_DIR" --arg build "$BUILD_CMD" --arg start "$START_CMD" \
      --argjson env "$ENV_FIXED" '{
        type:"web_service", name:"nimkat-staging", ownerId:$owner,
        repo:$repo, branch:$branch, autoDeploy:"no", rootDir:$root,
        buildCommand:$build, startCommand:$start, instanceType:"free",
        envVars:$env }'
  fi
}

full_env_body(){ # $1 = staging domain → full merged env set (PATCH/PUT-safe)
  jq -n --arg dom "$1" --argjson fixed "$ENV_FIXED" '{
    envVars: ($fixed + [
      {key:"APP_ORIGINS",    value:("https://"+$dom)},
      {key:"PUBLIC_SITE_URL",value:("https://"+$dom)},
      {key:"SITE_URL",       value:("https://"+$dom)}
    ]) }'
}

# ---------------------------------------------------------------------------
if [ "$DRY_RUN" = "1" ]; then
  say "DRY-RUN — no network calls will be made."
  say "Planned settings (§3.ب):"
  printf '  Service Name : %s (NEW service only; existing services untouched)\n' "$SERVICE_NAME"
  printf '  Repo/Branch  : %s @ %s (autoDeploy=off)\n' "$REPO" "$BRANCH"
  printf '  Deploy Commit: %s (pinned)\n' "$PINNED_COMMIT"
  printf '  Root         : %s\n' "$ROOT_DIR"
  printf '  Build        : %s\n' "$BUILD_CMD"
  printf '  Start        : %s   (npx start is NOT valid — verified)\n' "$START_CMD"
  printf '  Instance     : Free   | Health: /   | Port: $PORT (Render default)\n'
  printf '  Disk         : none (ephemeral SQLite — smoke profile)\n'
  say "Phase-1 env vars (non-secret):"
  printf '%s\n' "$ENV_FIXED" | jq -r '.[] | "  \(.key)=\(.value)"'
  say "Phase-2 env vars (after domain assignment):"
  printf '%s\n' "$(full_env_body "nimkat-staging-XXXX.onrender.com")" | jq -r '.envVars[-3:][] | "  \(.key)=\(.value)"'
  say "Sequence: owners → name-collision abort check → create (domain auto-assigned) →"
  say "          cancel non-pinned auto-deploy → env PATCH (domain) → pinned deploy → wait live →"
  say "          service-config assert (free/no-disk) → health → staging-smoke.sh → render-security-battery.sh"
  say "DRY-RUN OK — payload JSON validated."
  exit 0
fi

# ---------------------------------------------------------------------------
# Phase 0 — identity + safety checks (read-only)
# ---------------------------------------------------------------------------
say "Phase 0: validating key + listing workspaces…"
OWNERS=$(rapi GET "/owners")
OWNER_ID="${RENDER_OWNER_ID:-$(printf '%s' "$OWNERS" | jq -r '(.[0].owner // .[0]).id // empty')}"
[ -n "$OWNER_ID" ] || die "could not resolve owner id (set RENDER_OWNER_ID)"
say "owner id resolved (never printed)."

say "Phase 0: abort-check — scanning existing services (read-only audit)…"
SERVICES=$(rapi GET "/services?limit=100")
printf '%s' "$SERVICES" | jq -r '.[] | (.service // .) | "  READ-ONLY-AUDIT: id=\(.id)  name=\(.name)  branch=\(.branch)  suspended=\(.suspended // "-")"' >&2
if printf '%s' "$SERVICES" | jq -e '.[] | (.service // .) | select(.name == "nimkat-staging")' >/dev/null; then
  die "a service named 'nimkat-staging' ALREADY exists — per owner step 1 nothing existing may be replaced. Aborting without any change."
fi
say "no name collision — safe to create a NEW service."

# ---------------------------------------------------------------------------
# Phase 1 — create service (domain is auto-assigned immediately)
# ---------------------------------------------------------------------------
say "Phase 1: creating NEW free web service 'nimkat-staging'…"
BODY=$(create_body 1)
CREATED=$(rapi_soft POST "/services" "$BODY") || die "network error on create"
if [ "$RAPI_CODE" = "400" ] && printf '%s' "$CREATED" | grep -qi 'healthCheckPath'; then
  say "healthCheckPath rejected by API — retrying without it (health verified manually anyway)"
  BODY=$(create_body 0)
  CREATED=$(rapi POST "/services" "$BODY")
fi
if [ "$RAPI_CODE" -lt 200 ] || [ "$RAPI_CODE" -ge 300 ]; then
  printf '%s' "$CREATED" | redact >&2
  die "service create → HTTP $RAPI_CODE"
fi
SVC=$(printf '%s' "$CREATED" | jq -r '(.service // .).id')
[ -n "$SVC" ] || die "create response had no service id"
say "CREATED service id: $SVC  (only THIS id is ever mutated below)"

say "Phase 1: fetching auto-assigned domain…"
DOMAIN=""
for i in $(seq 1 30); do
  DOMAIN=$(rapi GET "/services/$SVC/domains" | jq -r '(.[] | (.domain // .).name // empty)' | head -1)
  [ -n "$DOMAIN" ] && break
  sleep 2
done
[ -n "$DOMAIN" ] || die "no domain assigned yet — check dashboard"
BASE="https://$DOMAIN"
say "staging URL: $BASE"

# ---------------------------------------------------------------------------
# Phase 2 — env with REAL domain, then ONE pinned deploy (single build)
# ---------------------------------------------------------------------------
say "Phase 2: setting APP_ORIGINS/PUBLIC_SITE_URL/SITE_URL → $BASE"
rapi PATCH "/services/$SVC/env-vars" "$(full_env_body "$DOMAIN")" >/dev/null \
  || rapi PUT "/services/$SVC/env-vars" "$(full_env_body "$DOMAIN")" >/dev/null

say "Phase 2: cancelling any auto-triggered deploy that is not the pinned commit…"
sleep 5
for d in $(rapi GET "/services/$SVC/deploys?limit=5" | jq -r --arg c "$PINNED_COMMIT" \
      '.[] | (.deploy // .) | select(.commit.id != $c) | select(.status == "created" or .status == "build_in_progress" or .status == "pre_deploy_in_progress") | .id'); do
  rapi_soft POST "/services/$SVC/deploys/$d/cancel" '{}' >/dev/null \
    && say "cancelled non-pinned deploy $d" || say "could not cancel $d (will simply not wait for it)"
done

say "Phase 2: triggering PINNED deploy of $PINNED_COMMIT…"
DEPLOYED=$(rapi POST "/services/$SVC/deploys" "$(jq -n --arg c "$PINNED_COMMIT" '{commitId:$c}')")
DEPLOY_ID=$(printf '%s' "$DEPLOYED" | jq -r '(.deploy // .).id')
[ -n "$DEPLOY_ID" ] || die "deploy trigger failed"
say "deploy id: $DEPLOY_ID — waiting for live (free tier can take 10–30 min)…"

elapsed=0; last=""
while [ "$elapsed" -lt "$MAX_DEPLOY_WAIT_SEC" ]; do
  st=$(rapi GET "/services/$SVC/deploys/$DEPLOY_ID" | jq -r '(.deploy // .).status')
  if [ "$st" != "$last" ]; then say "deploy status: $st"; last="$st"; fi
  case "$st" in
    live) break ;;
    build_failed|pre_deploy_failed|canceled|deactivated)
      die "deploy $DEPLOY_ID → $st — inspect build logs in Render dashboard, then re-run this script (it aborts on existing name; delete the failed service first or rename)." ;;
  esac
  sleep 20; elapsed=$((elapsed+20))
done
[ "$last" = "live" ] || die "timeout after ${MAX_DEPLOY_WAIT_SEC}s — deploy still building"

# ---------------------------------------------------------------------------
# Phase 3 — config assertions + health + smoke + security battery
# ---------------------------------------------------------------------------
say "Phase 3: asserting deployed service config (§3.ب)…"
rapi GET "/services/$SVC" | jq '{id:(.service//.).id, name:(.service//.).name,
  branch:(.service//.).branch, autoDeploy:(.service//.).autoDeploy,
  rootDir:(.service//.).rootDir, buildCommand:(.service//.).buildCommand,
  startCommand:(.service//.).startCommand, instanceType:(.service//.).instanceType,
  persistentDisk:((.service//.).serviceDetails.disk // null)}' >&2

say "Phase 3: health check…"
hcode=""
for i in $(seq 1 30); do
  hcode=$(curl -sS -m 30 -o /dev/null -w '%{http_code}' "$BASE/" || echo 000)
  [ "$hcode" = "200" ] && break
  sleep 10
done
[ "$hcode" = "200" ] || die "health check failed (last=$hcode)"
say "health: / → 200"

DIR="$(cd "$(dirname "$0")" && pwd)"
say "Phase 3: running staging-smoke.sh against $BASE"
BASE_URL="$BASE" bash "$DIR/staging-smoke.sh" || true

say "Phase 3: running render-security-battery.sh (S8-UX-020, edge mode)"
bash "$DIR/render-security-battery.sh" "$BASE" --mode edge || true

# ---------------------------------------------------------------------------
cat >&2 <<EOF

==================== STAGING DEPLOY SUMMARY ====================
1. Staging URL        : $BASE
2. Render service id  : $SVC
3. Deployed commit    : $PINNED_COMMIT
4. Build/Deploy       : live (see status lines above)
5. Smoke results      : see staging-smoke.sh output above (PASS/FAIL/BLOCKED)
6. S8-UX-020 battery  : see render-security-battery.sh output above
7. Config             : Free instance, no Disk, autoDeploy=off, pinned deploy
8. Demo safety        : read-only audit list printed in Phase 0 —
                        no existing service was modified (script is create-only)
Paste the FULL console output back to the agent — it contains no secrets.
================================================================
EOF
