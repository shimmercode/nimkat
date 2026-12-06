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
# SECURITY HARDENING (post-audit patches F1/F1b/F2b/F2c/F3):
#   F1  — API key lives ONLY in a 0600 temp file handed to curl via `-H @file`;
#         it never expands into a command-line argument → never in the
#         process list.
#   F1b — every printed API error body passes a stronger redactor (rnd_* of
#         any shape, Bearer values, KEY= assignments) before logging.
#   F2b — env-vars: PATCH first with a REAL PUT fallback (dead code removed);
#         both paths mock-tested.
#   F2c — HTTP status plumbing moved to a 0600 temp file: shell variables set
#         inside command substitution (subshell) cannot propagate to the
#         parent — the previous variable-based plumbing would have crashed
#         after the FIRST successful API call (latent bug found during this
#         patch round; never fired before because only dry-run/blocked
#         network paths had been executed).
#   F3  — EXIT/INT/TERM traps remove all temp files on every exit path.
#
# Test hooks (offline mock tests ONLY — leave unset in production):
#   NIMKAT_RENDER_API_BASE  default https://api.render.com/v1
#   NIMKAT_HEALTH_WAIT_SEC  default 10 (sleep between health retries)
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
HEALTH_WAIT_SEC="${NIMKAT_HEALTH_WAIT_SEC:-10}"
DRY_RUN=0
[ "${1:-}" = "--dry-run" ] && DRY_RUN=1

say(){ printf '[%s] %s\n' "$(date -u '+%H:%M:%SZ')" "$*" >&2; }
die(){ say "FATAL: $*"; exit 1; }

command -v curl >/dev/null || die "curl is required"
command -v jq    >/dev/null || die "jq is required (apt install jq / brew install jq)"

# ---------------------------------------------------------------------------
# Secret hygiene (F1/F1b/F3): the key is read from the environment only,
# written to a 0600 temp file and handed to curl as `-H @file` (never in
# argv/process list); HTTP status codes travel via a second 0600 temp file
# (F2c); printed API error bodies pass the redactor (F1b); EXIT/INT/TERM
# traps clean everything up (F3). Required only for a real run; --dry-run
# needs no key and no network.
# ---------------------------------------------------------------------------
AUTHF=""; CODEF=""
if [ "$DRY_RUN" = "0" ]; then
  if [ -z "${RENDER_API_KEY:-}" ]; then
    die "RENDER_API_KEY is not set. Export it in your shell (do NOT pass it as a CLI argument — it would leak into logs)."
  fi
  AUTHF=$(mktemp); chmod 600 "$AUTHF"
  CODEF=$(mktemp); chmod 600 "$CODEF"
  # no trailing newline → exactly one header line for `-H @file`
  printf 'Authorization: Bearer %s' "$RENDER_API_KEY" > "$AUTHF"
  trap 'rm -f "$AUTHF" "$CODEF"' EXIT
  trap 'exit 130' INT
  trap 'exit 143' TERM
fi

redact(){ sed -E 's/rnd_[A-Za-z0-9_.-]+/rnd_…REDACTED/g; s/(Bearer +)[^[:space:]]+/\1…REDACTED/g; s/(RENDER_API_KEY[=:])[^[:space:]]+/\1…REDACTED/g'; }

API="${NIMKAT_RENDER_API_BASE:-https://api.render.com/v1}"

rapi_soft(){ # <METHOD> <path> [json-body] — body→stdout, HTTP code→$CODEF file; network fail → code 000 + return 1
  local m="$1" p="$2" body="${3:-}" out
  if [ -n "$body" ]; then
    out=$(curl -sS -m 90 -X "$m" -H @"$AUTHF" \
      -H 'content-type: application/json' -H 'accept: application/json' \
      -w $'\n%{http_code}' -d "$body" "$API$p") || { printf '000' > "$CODEF"; echo ""; return 1; }
  else
    out=$(curl -sS -m 90 -X "$m" -H @"$AUTHF" \
      -H 'accept: application/json' \
      -w $'\n%{http_code}' "$API$p") || { printf '000' > "$CODEF"; echo ""; return 1; }
  fi
  printf '%s' "$out" | tail -n1 > "$CODEF"
  printf '%s' "$out" | sed '$d'
}
rapi_code(){ # <METHOD> <path> [json-body] → prints only the HTTP code (body discarded)
  rapi_soft "$@" >/dev/null || true
  cat "$CODEF" 2>/dev/null || echo 000
}
rapi(){ # <METHOD> <path> [json-body] — prints body; dies on network or HTTP error
  local out code
  out=$(rapi_soft "$@") || die "network error calling $2 (exit 35-style firewall block?)"
  code=$(cat "$CODEF" 2>/dev/null || echo 000)
  if [ "$code" -lt 200 ] || [ "$code" -ge 300 ]; then
    printf '%s' "$out" | redact >&2
    die "API $1 $2 → HTTP $code"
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
  say "          cancel non-pinned auto-deploy → env PATCH (PUT fallback) → pinned deploy → wait live →"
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
create_service(){ # $1 = payload → prints created JSON; fail-closed on any non-2xx
  local out code
  out=$(rapi_soft POST "/services" "$1") || true
  code=$(cat "$CODEF" 2>/dev/null || echo 000)
  if [ "$code" = "400" ] && printf '%s' "$out" | grep -qi 'healthCheckPath'; then
    say "healthCheckPath rejected by API — retrying without it (health is verified manually anyway)"
    out=$(rapi_soft POST "/services" "$(create_body 0)") || true
    code=$(cat "$CODEF" 2>/dev/null || echo 000)
  fi
  if [ "$code" -lt 200 ] || [ "$code" -ge 300 ]; then
    printf '%s' "$out" | redact >&2
    die "service create → HTTP $code (free tier refused / card or upgrade requested? → per owner authorization: STOP, report, do not work around)"
  fi
  printf '%s' "$out"
}

say "Phase 1: creating NEW free web service 'nimkat-staging'…"
CREATED=$(create_service "$(create_body 1)")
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
env_set(){ # $1 = envVars payload — PATCH first, REAL PUT fallback (F2b); dies only on total failure
  local body="$1" code
  code=$(rapi_code PATCH "/services/$SVC/env-vars" "$body")
  case "$code" in 2*) say "env-vars set via PATCH (HTTP $code)"; return 0 ;; esac
  say "PATCH env-vars → HTTP $code — trying PUT fallback (older API surface)…"
  code=$(rapi_code PUT "/services/$SVC/env-vars" "$body")
  case "$code" in
    2*) say "env-vars set via PUT (HTTP $code)"; return 0 ;;
    *)  die "could not set env-vars (PATCH and PUT both failed; last HTTP $code)" ;;
  esac
}

say "Phase 2: setting APP_ORIGINS/PUBLIC_SITE_URL/SITE_URL → $BASE"
env_set "$(full_env_body "$DOMAIN")"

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
  hcode=$(curl -sS -m 30 -o /dev/null -w '%{http_code}' "$BASE/" || true)
  : "${hcode:=000}"
  [ "$hcode" = "200" ] && break
  sleep "$HEALTH_WAIT_SEC"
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
