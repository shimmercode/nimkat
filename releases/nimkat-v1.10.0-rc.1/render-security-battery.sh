#!/usr/bin/env bash
# ============================================================================
# render-security-battery.sh — S8-UX-020 post-deploy security battery
#
# Ten checks against a LIVE Nimkat deployment, proving on the real
# environment what the local suite (backend 126/126 + E2E 60/60) proved on
# code: edge-anchored IP trust, XFF/XRI spoof futility, Origin/XFH guard,
# contact & OTP rate-limit enforcement, backend non-exposure, cookie flags,
# SSE.
#
# Usage:
#   ./render-security-battery.sh https://nimkat-staging-xxxx.onrender.com          # edge mode (default)
#   ./render-security-battery.sh http://127.0.0.1:5173 --no-edge                   # local validation mode
#
# MODE SEMANTICS (important, documented in S8-UX-020):
#   edge    — a real edge proxy (Render) APPENDS the client IP to X-Forwarded-
#             For; TRUST_PROXY=1 makes only that last entry authoritative.
#             Client-side XFF/XRI rotation must NOT rotate the limiter bucket
#             → rate-limited answers prove security.
#   no-edge — target without a real edge (local Next proxy forwards client
#             headers verbatim). Rotation of XFF then DOES rotate the bucket:
#             that is the documented no-edge limitation of forwarded headers,
#             not a regression. The battery asserts the MECHANISM instead
#             (keying follows the trusted last entry).
#
# Requires: curl, node. Self-contained; no secrets needed; safe to paste output.
# ============================================================================
set -u
BASE="${1:-}"
shift || true
MODE="edge"
while [ $# -gt 0 ]; do
  case "$1" in
    --mode)   MODE="${2:-edge}"; shift 2 ;;
    --no-edge) MODE="no-edge"; shift ;;
    *) shift ;;
  esac
done
[ -z "$BASE" ] && { echo "usage: $0 <base-url> [--mode edge|no-edge|--no-edge]"; exit 2; }
BASE="${BASE%/}"
HOST="${BASE#https://}"; HOST="${HOST#http://}"; HOST="${HOST%%/*}"

PASS=0; FAIL=0; BLOCKED=0
T0=$(date -u +%FT%TZ); S0=$(date +%s)
res(){ printf '%-9s %s\n' "[$1]" "$2"; if [ "$1" = PASS ]; then PASS=$((PASS+1)); elif [ "$1" = FAIL ]; then FAIL=$((FAIL+1)); else BLOCKED=$((BLOCKED+1)); fi; }
T(){ curl -s --max-time 25 "$@"; }
TC(){ curl -s --max-time 25 -o /dev/null -w '%{http_code}' "$@"; }
num(){ node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{const j=JSON.parse(d);const v=eval('j'+process.argv[1]);console.log(v===undefined?'':v)}catch(e){console.log('')}})" "$1"; }

echo "== Nimkat S8-UX-020 security battery — BASE=$BASE MODE=$MODE — started $T0 =="

# T1 health ------------------------------------------------------------------
c=$(TC "$BASE/")
[ "$c" = "200" ] && res PASS "T1 health / → 200" || res FAIL "T1 health / → $c (expected 200)"

# T2 evil Origin (unauthenticated, real route PUT /api/club/profile) ---------
c=$(TC -X PUT "$BASE/api/club/profile" -H 'content-type: application/json' \
      -H 'Origin: https://evil.example' -d '{}')
[ "$c" = "403" ] && res PASS "T2 evil Origin PUT via proxy → 403 (Origin guard live)" \
                || res FAIL "T2 evil Origin PUT → $c (expected 403 — S8-UX-020① regression?)"

# T3 same-Origin (passes guard, unauthenticated) ------------------------------
c=$(TC -X PUT "$BASE/api/club/profile" -H 'content-type: application/json' \
      -H "Origin: $BASE" -d '{}')
[ "$c" = "401" ] && res PASS "T3 same-Origin PUT unauthenticated → 401 (guard passed, auth enforced)" \
                || res FAIL "T3 same-Origin PUT → $c (expected 401)"

# T4 spoofed X-Forwarded-Host + evil Origin -----------------------------------
c=$(TC -X PUT "$BASE/api/club/profile" -H 'content-type: application/json' \
      -H 'Origin: https://evil.example' -H 'x-forwarded-host: evil.example' -d '{}')
[ "$c" = "403" ] && res PASS "T4 spoofed X-Forwarded-Host + evil Origin → 403 (client XFH not trusted)" \
                || res FAIL "T4 spoofed XFH → $c (expected 403 — XFH leaking into trust?)"

# T5 contact rate limit under client-side XFF rotation (S8-UX-020②) -----------
# 7 posts, rotating the CLIENT-supplied XFF value.
okn=0; lim=0
for i in 1 2 3 4 5 6 7; do
  c=$(TC -X POST "$BASE/api/contact" -H 'content-type: application/json' \
        -H "X-Forwarded-For: 9.9.9.$i" \
        -d "{\"name\":\"RC Battery\",\"message\":\"پیام آزمایشی باتری امنیتی چرخش XFF شماره $i\"}")
  [ "$c" = "200" ] && okn=$((okn+1))
  [ "$c" = "429" ] && lim=$((lim+1))
done
case "$MODE" in
  edge)    [ "$lim" -ge 2 ] && res PASS "T5 contact 7×rotated-XFF (edge) → limited=$lim ok=$okn (rotation futile)" \
                                    || res FAIL "T5 contact rotated-XFF (edge) → limited=$lim ok=$okn — BYPASS LIVE (S8-UX-020② regression!)" ;;
  no-edge) [ "$okn" -ge 6 ] && res PASS "T5 contact 7×rotated-XFF (no-edge) → ok=$okn lim=$lim (mechanism: keying follows trusted last XFF entry — documented no-edge behavior)" \
                                    || res FAIL "T5 contact rotated-XFF (no-edge) → ok=$okn lim=$lim (expected rotation to work without an edge)" ;;
esac

# T6 X-Real-IP must never key the bucket (S8-UX-020) ---------------------------
okn=0; lim=0
for i in 1 2 3 4 5 6 7; do
  c=$(TC -X POST "$BASE/api/contact" -H 'content-type: application/json' \
        -H "X-Real-IP: 8.8.8.$i" \
        -d "{\"name\":\"RC Battery\",\"message\":\"پیام آزمایشی باتری چرخش X-Real-IP شماره $i\"}")
  [ "$c" = "200" ] && okn=$((okn+1))
  [ "$c" = "429" ] && lim=$((lim+1))
done
[ "$lim" -ge 2 ] && res PASS "T6 contact 7×rotated-X-Real-IP → limited=$lim ok=$okn (XRI ignored)" \
                || res FAIL "T6 rotated X-Real-IP → limited=$lim ok=$okn — XRI seems honored (regression!)"

# T7 admin login → session cookie flags ---------------------------------------
AJ=$(mktemp); hdr=$(mktemp)
trap 'rm -f "${AJ:-}" "${hdr:-}"' EXIT      # F3: clean session temp files on any exit path
trap 'exit 130' INT
trap 'exit 143' TERM
otp=$(T -X POST "$BASE/api/auth/otp/request" -H 'content-type: application/json' -d '{"mobile":"09120000000"}')
devcode=$(printf '%s' "$otp" | num '.devCode')
if [ -n "$devcode" ]; then
  T -c "$AJ" -D "$hdr" -X POST "$BASE/api/auth/otp/verify" -H 'content-type: application/json' \
      -d "{\"mobile\":\"09120000000\",\"code\":\"$devcode\",\"role\":\"admin\"}" >/dev/null
  role=$(T -b "$AJ" "$BASE/api/auth/me" | num '.user.role')
  # assert: at least ONE Set-Cookie line (the session cookie) carries all three flags
  sessline=$(grep -i '^set-cookie' "$hdr" | grep -i 'partitioned' | head -1)
  ok=1
  [ -n "$(printf '%s' "$sessline" | grep -i 'Secure')" ] || { ok=0; res FAIL "T7 no Set-Cookie with Partitioned+Secure (lines: $(grep -ci '^set-cookie' "$hdr"))"; }
  [ -n "$(printf '%s' "$sessline" | grep -i 'samesite=none')" ] || { ok=0; res FAIL "T7 session cookie missing SameSite=None: $sessline"; }
  [ -n "$sessline" ] || { ok=0; res FAIL "T7 no Partitioned cookie found in $(grep -ci '^set-cookie' "$hdr") set-cookie lines"; }
  [ "$role" = "admin" ] || { ok=0; res FAIL "T7 session role=$role (expected admin)"; }
  [ "$ok" = "1" ] && res PASS "T7 session cookie Secure+SameSite=None+Partitioned, role=admin"
else
  res BLOCKED "T7 cookie-flag check — no devCode (OTP bucket exhausted earlier? run battery before flood-based checks or on fresh deploy)"
fi

# T8 SSE with session ----------------------------------------------------------
if [ -n "$devcode" ] && [ -s "$AJ" ]; then
  sse=$(T -N --max-time 6 -b "$AJ" "$BASE/api/events" | head -c 300)
  printf '%s' "$sse" | grep -q 'connected' && res PASS "T8 SSE stream → connected event" || res FAIL "T8 SSE no connected event (first 300B: $(printf '%s' "$sse" | head -c 80))"
else
  res BLOCKED "T8 SSE-with-session — skipped (no session from T7)"
fi

# T9 direct backend exposure ----------------------------------------------------
p1=$(curl -s -m 8 -o /dev/null -w '%{http_code}' "https://$HOST:8000/" 2>/dev/null)
p2=$(curl -s -m 8 -o /dev/null -w '%{http_code}' "http://$HOST:8000/"  2>/dev/null)
: "${p1:=000}"; : "${p2:=000}"
{ [ "$p1" = "000" ] && [ "$p2" = "000" ]; } \
  && res PASS "T9 backend port 8000 unreachable from outside (https=$p1 http=$p2 — embedded backend loopback-only)" \
  || res FAIL "T9 backend port 8000 reachable?! https=$p1 http=$p2 — network isolation broken"

# T10 OTP flood to the configured per-IP limit (S8-UX-020①/③) ------------------
LIMIT="${NIMKAT_OTP_IP_LIMIT:-500}"
SENT=$((LIMIT+25)); okn=0; lim=0; err=0
for i in $(seq 1 "$SENT"); do
  MOB=$(printf '0914%07d' $(( (i*7919 + (RANDOM*32768+RANDOM)) % 10000000 )))
  c=$(TC -X POST "$BASE/api/auth/otp/request" -H 'content-type: application/json' \
        -H "X-Forwarded-For: 9.9.8.1" -d "{\"mobile\":\"$MOB\"}")
  case "$c" in
    200) okn=$((okn+1)) ;;
    429) lim=$((lim+1)) ;;
    *)   err=$((err+1)) ;;
  esac
done
{ [ "$lim" -ge 1 ] && [ "$okn" -le "$LIMIT" ] && [ "$err" -le 5 ]; } \
  && res PASS "T10 OTP flood ×$SENT (distinct mobiles) → accepted=$okn (≤$LIMIT) limited=$lim errors=$err — per-IP bucket enforced" \
  || res FAIL "T10 OTP flood → accepted=$okn limited=$lim errors=$err (expected 429s and accepted≤$LIMIT)"

rm -f "$AJ" "$hdr"

S1=$(date +%s)
echo
echo "== SUMMARY: PASS=$PASS FAIL=$FAIL BLOCKED=$BLOCKED — elapsed $((S1-S0))s — mode=$MODE =="
if [ "$MODE" = "edge" ]; then
  echo "Interpretation: T5/T6 429-under-rotation proves the client CANNOT bypass contact rate limiting"
  echo "behind the real edge; T10 proves the OTP per-IP bucket. FAILs here = S8-UX-020 regressions on Render."
else
  echo "Interpretation: no-edge mode asserts the documented MECHANISM (trusted last XFF entry), not edge security."
  echo "The security assertions (rotation futile) run only in edge mode against the real Render edge."
fi
echo "Note: any FAIL needs investigation (new S8-UX-xx ID). BLOCKED = precondition missing on this run."
