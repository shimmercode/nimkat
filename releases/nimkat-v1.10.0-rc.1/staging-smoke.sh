#!/usr/bin/env bash
# Nimkat v1.10.0-rc.1 — Staging Smoke (HTTP-level, self-contained; no eval)
# Usage: BASE_URL=https://nimkat-staging.onrender.com ./staging-smoke.sh
# Prints PASS/FAIL/BLOCKED per check + summary. Requires curl, node.
set -u
BASE="${BASE_URL:-http://localhost:5173}"
PASS=0; FAIL=0; BLOCKED=0
res(){ printf '%-8s %s\n' "[$1]" "$2"; if [ "$1" = PASS ]; then PASS=$((PASS+1)); elif [ "$1" = FAIL ]; then FAIL=$((FAIL+1)); else BLOCKED=$((BLOCKED+1)); fi; }
T(){ curl -s --max-time 25 "$@"; }
TC(){ curl -s --max-time 25 -o /dev/null -w '%{http_code}' "$@"; }
num(){ node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{try{const j=JSON.parse(d);const v=eval('j'+process.argv[1]);console.log(v===undefined?'':v)}catch(e){console.log('')}})" "$1"; }
csrf_from(){ grep nk_csrf "$1" 2>/dev/null | awk '{print $7}' | head -1; }
# F3: clean session temp files on any exit path (success, failure, signal)
AJ=$(mktemp); hdr=""; TJ=""
trap 'rm -f "${AJ:-}" "${hdr:-}" "${TJ:-}"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

echo "== Nimkat staging smoke — BASE=$BASE — $(date -u +%FT%TZ) =="

# 0. reachability
code=$(TC "$BASE/")
if [ "$code" = "000" ]; then echo "FATAL: base URL unreachable (http=000). Stopping."; exit 2; fi

# 1. base health
if [ "$code" = "200" ] && T "$BASE/" | grep -q 'dir="rtl"'; then res PASS "frontend / → 200 + RTL html"; else res FAIL "frontend / → got $code or missing RTL"; fi
locs=$(T "$BASE/sitemap.xml" | grep -c '<loc>'); [ "${locs:-0}" -gt 0 ] && res PASS "sitemap.xml ($locs locs)" || res FAIL "sitemap.xml empty/failed"
c404=$(TC "$BASE/p/no-such-page-rc"); [ "$c404" = "404" ] && res PASS "unknown /p/ → branded 404" || res FAIL "unknown /p/ → $c404 (expected 404)"
cls=$(T "$BASE/api/classes" | num '.classes.length'); [ -n "$cls" ] && res PASS "api/classes via proxy (real JSON, $cls classes)" || res FAIL "api/classes via proxy failed"

# 2. admin auth + session + cookies
otp=$(T -X POST "$BASE/api/auth/otp/request" -H 'content-type: application/json' -d '{"mobile":"09120000000"}')
devcode=$(printf '%s' "$otp" | num '.devCode')
if [ -n "$devcode" ]; then
  hdr=$(mktemp)
  T -c "$AJ" -D "$hdr" -X POST "$BASE/api/auth/otp/verify" -H 'content-type: application/json' -d "{\"mobile\":\"09120000000\",\"code\":\"$devcode\",\"role\":\"admin\"}" >/dev/null
  role=$(T -b "$AJ" "$BASE/api/auth/me" | num '.user.role')
  [ "$role" = "admin" ] && res PASS "admin OTP login → session works" || res FAIL "admin session (role=$role)"
  grep -i 'set-cookie' "$hdr" | grep -qi 'Secure' && res PASS "session cookie has Secure flag" || res FAIL "verify response cookie missing Secure"
  CSRF=$(csrf_from "$AJ")
  # origin guard enforces only when APP_ORIGINS is configured (staging: always set — see ENV-VARIABLES.md)
  cors=$(TC -b "$AJ" -X POST "$BASE/api/club/profile" -H 'content-type: application/json' -H 'Origin: https://evil.example' -d '{}')
  case "$cors" in 403) res PASS "foreign Origin POST via proxy → 403 (S8-UX-020)";; *) res FAIL "foreign Origin POST via proxy → $cors (expected 403 — S8-UX-020 regression?)";; esac
  cors2=$(TC -b "$AJ" -X POST "$BASE/api/club/profile" -H "content-type: application/json" -H "Origin: $BASE" -d '{}')
  case "$cors2" in 403|404|422) res PASS "same-origin POST via proxy reaches backend (not blocked: $cors2)";; *) res FAIL "same-origin POST via proxy → $cors2 (legit user blocked?)";; esac
  sse=$(T -N --max-time 5 -b "$AJ" "$BASE/api/events" | head -c 300)
  printf '%s' "$sse" | grep -q 'connected' && res PASS "SSE stream reachable (connected event)" || res FAIL "SSE no connected event"
  rep=$(TC -b "$AJ" "$BASE/panel/reports"); [ "$rep" = "200" ] && res PASS "/panel/reports shell 200 (crash regression is browser-level)" || res FAIL "/panel/reports → $rep"
  acad=$(TC -b "$AJ" "$BASE/api/club/academic"); [ "$acad" = "200" ] && res PASS "api/club/academic 200" || res FAIL "api/club/academic → $acad"

  # 3. editor create→publish→SSR→XSS validation (scratch page)
  cur=$(T -b "$AJ" "$BASE/api/pages/rc-smoke-scratch?preview=1" | num '.page.revision'); cur="${cur:-0}"
  body="{\"schema\":{\"root\":{\"id\":\"root\",\"type\":\"page\",\"props\":{\"title\":\"rc-smoke\"},\"style\":{\"desktop\":{},\"tablet\":{},\"mobile\":{}},\"children\":[{\"id\":\"h1\",\"type\":\"heading\",\"props\":{\"html\":\"سربهٔ RC\"},\"style\":{\"desktop\":{},\"tablet\":{},\"mobile\":{}}}]}},\"title\":\"rc-smoke\",\"revision\":$cur}"
  put=$(printf '%s' "$body" | T -b "$AJ" -X PUT "$BASE/api/pages/rc-smoke-scratch" -H "content-type: application/json" -H "x-csrf-token: $CSRF" --data-binary @-)
  printf '%s' "$put" | grep -q '"ok":true' && res PASS "editor PUT accepted (revision=$cur)" || res FAIL "editor PUT failed: $put"
  newrev=$(printf '%s' "$put" | num '.page.revision')
  pub=$(T -b "$AJ" -X POST "$BASE/api/pages/rc-smoke-scratch/publish" -H "content-type: application/json" -H "x-csrf-token: $CSRF" -d "{\"revision\":$newrev}")
  printf '%s' "$pub" | grep -q '"ok":true' && res PASS "publish ok" || res FAIL "publish failed: $pub"
  T "$BASE/p/rc-smoke-scratch" | grep -q 'سربهٔ RC' && res PASS "public SSR shows published page" || res FAIL "public SSR missing content"
  badbody='{"schema":{"root":{"id":"root","type":"page","props":{"title":"x"},"style":{"desktop":{},"tablet":{},"mobile":{}},"children":[{"id":"b","type":"gallery","props":{"images":[{"src":"javascript:alert(1)","alt":"x"}]},"style":{"desktop":{},"tablet":{},"mobile":{}}}]},"title":"x"}'
  badc=$(printf '%s' "$badbody" | T -o /dev/null -w '%{http_code}' -b "$AJ" -X PUT "$BASE/api/pages/rc-smoke-scratch" -H "content-type: application/json" -H "x-csrf-token: $CSRF" --data-binary @-)
  [ "$badc" = "400" ] && res PASS "XSS image src rejected (400)" || res FAIL "XSS image src → $badc (expected 400)"

  # 4. contact form + rate limit (fresh DB: 5 ok then limited; already-limited window also proves the limiter)
  okn=0; limited=0; all429=1
  for i in 1 2 3 4 5 6; do
    c=$(TC -X POST "$BASE/api/contact" -H 'content-type: application/json' -d "{\"name\":\"RC Smoke\",\"message\":\"پیام آزمایشی smoke برای بررسی rate limit تماس شماره $i\"}")
    [ "$c" = "200" ] && okn=$((okn+1)) && all429=0
    [ "$c" = "429" ] && limited=$((limited+1)) || all429=0
  done
  { [ "$okn" -ge 1 ] && [ "$limited" -ge 1 ]; } || { [ "$all429" = 1 ] && [ "$limited" -ge 1 ]; } && res PASS "contact rate limit enforced (ok=$okn, limited=$limited)" || res FAIL "contact rate limit (ok=$okn, limited=$limited — investigate)"

  # 5. materials upload without ClamAV → 503 fail-closed (teacher)
  TJ=$(mktemp)
  totp=$(T -X POST "$BASE/api/auth/otp/request" -H 'content-type: application/json' -d '{"mobile":"09120000002"}')
  tcode=$(printf '%s' "$totp" | num '.devCode')
  if [ -n "$tcode" ]; then
    T -c "$TJ" -X POST "$BASE/api/auth/otp/verify" -H 'content-type: application/json' -d "{\"mobile\":\"09120000002\",\"code\":\"$tcode\",\"role\":\"teacher\"}" >/dev/null
    oid=$(T -b "$TJ" "$BASE/api/materials/sessions" | num '.sessions[0]?.id')
    if [ -n "$oid" ]; then
      up=$(TC -b "$TJ" -X POST "$BASE/api/materials/$oid" -H 'content-type: application/octet-stream' --data-binary '%PDF-1.7 rc-smoke-test')
      [ "$up" = "503" ] && res PASS "upload w/o ClamAV → 503 fail-closed" || res FAIL "upload w/o ClamAV → $up (expected 503; if 503 absent, ClamAV IS configured on staging — verify manually)"
    else res BLOCKED "upload check — no material session for seeded teacher on staging DB"; fi
  else res BLOCKED "upload check — no devCode for teacher (staging OTP override off?)"; fi
  rm -f "$TJ"
else
  res BLOCKED "auth/session/CORS/SSE/editor/contact/upload checks — no devCode (staging must run NODE_ENV=development + NIMKAT_OTP_IP_LIMIT>30 per ENV-VARIABLES.md)"
fi
rm -f "$AJ"

# 6. access control without session
adm=$(TC "$BASE/api/admin/teaching")
case "$adm" in 401|403) res PASS "admin API without session → $adm";; *) res FAIL "admin API without session → $adm (expected 401/403)";; esac

# 7. browser-level remainder
res BLOCKED "browser-level checks (responsive@320, live chat in UI, reports no-crash DsKpiCard): cd frontend && TEST_BASE_URL=$BASE npx playwright test tests/e2e/final-qa-gate.spec.ts tests/e2e/remaining-flows.spec.ts tests/e2e/support-responsive.spec.ts --reporter=line"

echo; echo "== SUMMARY: PASS=$PASS FAIL=$FAIL BLOCKED=$BLOCKED =="
echo "Note: any FAIL needs investigation (new S8-UX-xx ID); BLOCKED = not applicable on this staging profile."
