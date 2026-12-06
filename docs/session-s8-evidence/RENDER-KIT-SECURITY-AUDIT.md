# ممیزی امنیتی نهایی کیت اجرای Render — پیش از اجرای Staging

> **⚠ به‌روزرسانی رأی:** رأی BLOCKED این سند مربوط به زمان ممیزی اولیه است. پس از مجوز مالک، هر پنج پچ (F1، F1b، F2b، F3، F4) + یک باگ نهفتهٔ کشف‌شده در همان راند (F2c) اعمال و با ۴۹ تست (۱۹ واحد + ۳۰ full-flow با Mock API) اثبات شد — **رأی جاری: `APPROVED FOR MANUAL EXECUTION`** (پیوست ه در انتهای همین سند؛ هش‌های معتبر همان‌هاست و هش‌های بخش ۱ obsolete شده‌اند).

**تاریخ:** 2026-12-06 · **نوبت:** ممیزی read-only (بدون commit/push، بدون هیچ فراخوانی تغییردهندهٔ Render، بدون ساخت سرویس، بدون ویرایش فایل موجود، بدون درخواست secret — طبق §۸ درخواست مالک)
**شاخه:** `arena/a0252607-nimkat` · **HEAD:** `246dc10faedc7a605bcc7427bb43d3ee4449b6e2` · **Working Tree:** تمیز (۰ فایل تغییرکرده)

---

## ۱. اصالت سه فایل و SHA-256 واقعی

هش‌ها از محتوای واقعی Working Tree محاسبه شد (`sha256sum`)؛ درخت تمیز است ⇒ هش‌ها دقیقاً محتوای کامیت‌شده در `9dba57b` هستند (`git diff 9dba57b HEAD -- <سه فایل>` خالی؛ `git status` خالی).

| فایل | SHA-256 (کامل) |
|---|---|
| `render-create-staging.sh` | `1b4a3d43b2a3171f31df756b734085f53cb9c7a82f8604826ba05ecf37959f29` |
| `render-security-battery.sh` | `e9966eb70de1124f88b09e76a82cd587fe9dc31b8457cea9d8ab58b95fff77a9` |
| `staging-smoke.sh` | `b549db12ca4094116aaf841ef124879bd1178406f05cd355d56f4d890638a194` |

## ۲. Commit و Branch

| بررسی | نتیجه |
|---|---|
| شاخه فعلی | `arena/a0252607-nimkat` ✓ |
| HEAD | `246dc10` == `origin/arena/a0252607-nimkat` (pushed) ✓ |
| Commit حاوی کیت اجرا | **`9dba57b`** (دو اسکریپت اصلی + برنامه؛ هر سه فایل با `git cat-file -e` در همین کامیت اثبات شد) + `ae07ef1` (workflow آرتیفکت) |
| Commit هدف Deploy | **`56ac3d8258b42a9b25026568df8a7e644fc35c7d`** — دقیقاً مطابق مقدار مصوب ✓؛ پیش‌فرضِ پین‌شده در خط ۳۶ اسکریپت (`PINNED_COMMIT="${NIMKAT_STAGING_COMMIT:-56ac3d8…}"`)؛ ancestor از HEAD و روی remote موجود ✓ |

## ۳. Create-only بودن — ماتریس کامل فراخوانی‌های API

هر فراخوانی شبکهٔ اسکریپت (از خوانش مستقیم کد، خطوط ۱۶۰–۲۵۰):

| # | Method + Endpoint | عمل | هدف | زمان |
|---|---|---|---|---|
| 1 | `GET /v1/owners` | خواندن | — | Phase 0 |
| 2 | `GET /v1/services?limit=100` | خواندن (فهرست فقط برای شواهد ممیزی) | — | Phase 0 |
| 3 | **`POST /v1/services`** | **ساخت سرویس جدید** | فقط `nimkat-staging` | Phase 1 |
| 4 | `GET /v1/services/$SVC/domains` | خواندن دامنه | فقط سرویس جدید | Phase 1 |
| 5 | `PATCH` (fallback `PUT`) `/v1/services/$SVC/env-vars` | به‌روزرسانی env | **فقط سرویس جدید** | Phase 2 |
| 6 | `GET /v1/services/$SVC/deploys` | خواندن | فقط سرویس جدید | Phase 2 |
| 7 | `POST /v1/services/$SVC/deploys/$d/cancel` | لغو deploy غیرپین‌شدهٔ **خودش** | فقط سرویس جدید | Phase 2 |
| 8 | **`POST /v1/services/$SVC/deploys`** | deploy پین‌شدهٔ `56ac3d8` | فقط سرویس جدید | Phase 2 |
| 9 | `GET /v1/services/$SVC/deploys/$ID` | polling وضعیت | فقط سرویس جدید | Phase 2 |
| 10 | `GET /v1/services/$SVC` | اثبات کانفیگ | فقط سرویس جدید | Phase 3 |
| 11 | `GET $BASE/` | health عمومی | دامنهٔ staging | Phase 3 |
| 12 | smoke + battery | فقط HTTP عمومی روی `$BASE` (ورودی کاربر) | فقط دامنهٔ staging | Phase 3 |

- **هیچ** `DELETE`/`suspend`/restart/دامنهٔ اختصاصی (`POST /domains`)/Disk در اسکریپت وجود ندارد (grep اثبات شد — صفر یافته).
- `$SVC` فقط از پاسخِ create می‌آید ⇒ هیچ مسیر کدی برای دست‌کاری سرویس دیگری وجود ندارد.
- هم‌نامی: قبل از create، فهرست سرویس‌ها با jq اسکریپت چک می‌شود؛ وجود `nimkat-staging` ⇒ `die` **قبل از هر تغییر** (سناریو با همان عبارت jq آزمون شد: WITH-collision → توقف، WITHOUT → ادامه).
- تماس با Demo (`nimkat-backend`): صفر — نام Demo فقط در یک کامنت/متغیر بی‌استفاده است؛ هر دو اسکریپت تست فقط به `$BASE` (آرگومان کاربر) درخواست می‌زنند.
- Payload create (خروجی واقعی سازندهٔ payload از خود اسکریپت): `type=web_service, name=nimkat-staging, repo=shimmercode/nimkat, branch=arena/a0252607-nimkat, autoDeploy=no, rootDir=frontend, buildCommand="npm ci --ignore-scripts && npm run build", startCommand="npm start", instanceType=free, healthCheckPath="/" + ۷ env بدون secret`. بدون هیچ فیلد disk/domain. ✓
- **نکتهٔ صادقانه:** «توقف در صورت درخواست کارت/ارتقای پلن» از مسیر خطای API اعمال می‌شود (`die` روی هر HTTP error) اما رفتار زندهٔ Render (مثلاً پیام کارت در فری‌تیر) از این‌جا قابل آزمون نیست → NOT VERIFIED.

## ۴. حفاظت از Secret — یافته‌ها

**PASS:** کلید فقط از env خوانده می‌شود (هرگز CLI/URL/فایل)؛ `set -x` وجود ندارد؛ پیام‌های die کلید ندارند؛ در URL هیچ secret نیست (فقط path/id)؛ بدنهٔ خطای API قبل از چاپ از `redact()` می‌گذرد؛ payloadها و envها فاقد secret؛ فایل‌های موقت (cookie jarهای smoke/battery) با `mktemp` (۰۶۰۰) ساخته و در مسیر عادی پاک می‌شوند؛ کلید در هیچ فایل/کامیت/آرتیفکت مخزن نیست.

**FAIL / یافته‌ها (پچ آماده — طبق §۸ این نوبت اعمال نشده):**

| ID | شدت | یافته | پچ پیشنهادی |
|---|---|---|---|
| **F1** | متوسط‌رو به پایین (gating) | کلید در **argv فرمان curl** بسط می‌یابد (`curl -H "Authorization: Bearer $RENDER_API_KEY"`، خطوط ۶۷ و ۷۲) → در طول فراخوانی در process list (`ps`) برای کاربران همان ماشین قابل دیدن است. روی ماشین شخصی تک‌کاربره ریسک عملاً ناچیز (کلید در env همان shell هم قابل خواندن است)، اما بند صریح §۴ شما را نقض می‌کند | هدر از فایل موقت ۰۶۰۰: `AUTHF=$(mktemp); chmod 600 "$AUTHF"; printf 'Authorization: Bearer %s\n' "$RENDER_API_KEY" >"$AUTHF"; trap 'rm -f "$AUTHF"' EXIT` و در `rapi_soft` جایگزینی `-H "Authorization: Bearer …"` با `-H @"$AUTHF"` |
| **F1b** | پایین | `redact()` فرم‌های غیراستاندارد توکن را کامل نمی‌پوشاند (آزمون T5: دنبالهٔ پس از `_` قابل‌دیدن ماند) | تقویت redact: `sed -E 's/rnd_[A-Za-z0-9_-]+/rnd_…REDACTED/g; s/(Bearer +)[^ ]+/Bearer …REDACTED/g'` |
| **F2b** | پایین | خط ۲۰۷–۲۰۸: `rapi PATCH … || rapi PUT …` — `rapi()` روی خطای HTTP داخلش `die` (exit) می‌کند ⇒ fallback PUT **کد مرده** است؛ اگر PATCH پشتیبانی نشود (۴۰۵) اسکریپت کل متوقف می‌شود (fail-closed، امن اما خشن) | PATCH با `rapi_soft` و چک کد، سپس PUT فقط در شکست |
| **F3** | پایین | هیچ `trap EXIT` برای پاک‌سازی فایل‌های موقت در خروج غیرعادی (cookie jarهای باتری حاوی کوکی نشست staging) | `trap 'rm -f "$AJ" "$hdr"' EXIT` در battery؛ مشابه در smoke |
| **F4** | پایین (فقط مسیر C) | فایل آرتیفکت workflow: `2>&1 \| tee` بدون `pipefail` در step → شکست اسکریپت می‌تواند step سبز جلوه دهد | هنگام کپی توسط مالک: `bash -o pipefail -c './render-create-staging.sh 2>&1 \| tee "$LOG"'` |
| نکته | صوری | حلقهٔ health در create: `curl … \|\| echo 000` می‌تواند «000000» تولید کند — فقط در پیام خطا؛ رفتار fail-closed سالم است | اختیاری |

- `set -euo pipefail` در اسکریپت اصلی ✓ (خط ۳۰). battery/smoke عمداً فقط `set -u` دارند (تا یک شکست تست، اجرای جمع‌آوری نتایج را قطع نکند — هر تست با `res` ثبت و در خلاصه گزارش می‌شود؛ این طراحی است، نه نقص).

## ۵. باتری امنیتی و Smoke — شمارش دقیق درخواست‌ها و منطق

**render-security-battery.sh (مجموع ~۵۴۸ درخواست در یک ران):**

| تست | درخواست‌ها | سقف مرتبط | سازگاری با env staging |
|---|---|---|---|
| T1 health | 1 GET `/` | — | — |
| T2/T3/T4 | 3 PUT `/api/club/profile` (evil-origin، same-origin، XFH جعلی+evil) | — | فقط خواندن گارد؛ بدون دادهٔ معتبر ⇒ هیچ mutation |
| T5 | **7 POST contact** با چرخش XFF کلاینت (`9.9.9.1..7`) | 5/10min/IP | ✓ (پس از smoke، سطل پر است → 429 ⇒ دورزدن ممکن نیست) |
| T6 | **7 POST contact** با چرخش X-Real-IP (`8.8.8.1..7`) | همان | ✓ — استدلال تمایزی: اگر XRI خوانده می‌شد → ۷ سطل تازه → 7×200 → FAIL؛ چون نادیده گرفته می‌شود → درخواست‌ها به سطل واقعیِ پر می‌روند → 429 → PASS. منطق صالم است حتی پس از T5 |
| T7/T8 | 2 OTP (admin) + verify + `me` + SSE | 500/15min/IP | ✓ (قبل از فلود T10 اجرا می‌شود) |
| T9 | 2 probe TCP به `host:8000` | — | معماری embedded: پورت داخلی فقط loopback ⇒ 000 مورد انتظار |
| T10 | **525 POST OTP** (موبایل‌های متمایز، XFF ثابت لبه‌شکل) | 500/15min/IP | ✓ پیش‌فرض `NIMKAT_OTP_IP_LIMIT=500` دقیقاً برابر env برنامه؛ اگر سقف عوض شود باید همان مقدار export شود |

- **edge / no-edge (تفاوت فنی):** در `edge` (هدف اصلی = Render)، لبهٔ واقعی IP کلاینت را به‌عنوان **آخرین** ورودی XFF append می‌کند و `TRUST_PROXY=1` فقط همان ورودی را معتمد می‌کند ⇒ چرخاندن XFF کلاینت فقط ورودی‌های چپِ لنگر را جابه‌جا می‌کند ⇒ سطل نمی‌چرخد ⇒ 429 = اثبات امنیت (T5/T6). در `no-edge` (ولیدیشن لوکال بدون لبهٔ واقعی) آخرین ورودی XFF همان جعلِ کلاینت است ⇒ چرخش، سطل را می‌چرخاند — این محدودیت مستند طراحی forwarded-header است، نه رگرسیون؛ باتری در این حالت فقط **مکانیزم** را می‌سنجد (کلیدپیروی از آخرین ورودی معتمد، نادیده‌گرفتن XRI، گارد Origin، کوکی، SSE).
- شکست هر تست → خط `[FAIL]` در خروجی + شمارندهٔ FAIL در خلاصه (هیچ FAIL به PASS تبدیل نمی‌شود؛ خروج غیرمنتظرهٔ HTTP در T10 به‌عنوان error شمرده و شرط PASS را سخت‌گیرانه‌تر می‌کند).
- **re-run امن است:** T5/T6/T10 در بازهٔ همان پنجره → همگی 429 → باز هم PASS (شرط‌ها با ≥ نوشته شده‌اند)؛ صفحهٔ `rc-smoke-scratch` با revision-guard همان slug بازنویسی می‌شود؛ ~۱۴ ردیف تماس در هر ران در DB staging می‌ماند (بی‌ضرر، DB seed). **یادداشت اجرا:** ران دوم battery تا ۱۵ دقیقه T7/T8 را BLOCKED می‌کند (سطل OTP پر) — رفتار صادقانهٔ طراحی‌شده.
- به Demo/Production هیچ درخواست تغییردهنده‌ای نمی‌رود: همهٔ هدف‌ها `$BASE` آرگومان‌کاربر است؛ هیچ URL هاردکدشده‌ای به دامنهٔ Demo وجود ندارد (grep اثبات).

**staging-smoke.sh (~۲۲ درخواست):** GET‌های عمومی (/, sitemap، 404 برندشده، api/classes، /panel/reports، academic، SSR صفحه)، OTP admin/teacher (devCode مسیر توسعه)، verify+me+کوکی، PUT صفحهٔ اسکرچ + publish + SSR + PUT بدنامن XSS (انتظار 400)، PUT profile با evil/same Origin (403/401/404/422 — بدون دادهٔ معتبر)، SSE، 6×contact (پوشش سقف 5/10min)، upload بدون ClamAV (انتظار 503 fail-closed)، API ادمین بی‌نشست (401/403). همه روی `$BASE`؛ fail هر بند → `[FAIL]`؛ مسدود بودن پیش‌نیاز → `[BLOCKED]`.

## ۶. Dry Run و سناریوها (همه آفلاین/بی‌اثر — شواهد در همین نشست اجرا شد)

| سناریو | نتیجه |
|---|---|
| Dry-run (بدون کلید/شبکه) | **PASS** — exit 0؛ کل پلن + env هر دو فاز چاپ شد؛ payloadها اعتبارسنجی jq |
| سناریوی سرویس هم‌نام | **PASS** (شبیه‌سازی با عبارت jq خودِ اسکریپت) — WITH: تشخیص ⇒ die قبل از create؛ WITHOUT: ادامه |
| نبود Commit هدف / خطای API زندهٔ Render | **NOT VERIFIED** — نیازمند کلید و Render واقعی؛ فقط این می‌دانیم: هر HTTP error ⇒ `die` + چاپ بدنهٔ redact‌شده + exit 1 (fail-closed) |
| قطع شبکه | **PASS** — اجرای واقعی با کلید جعلی در سندباکس بلاک: exit 1 + `FATAL: network error calling /owners` قبل از هر mutation (T4a) |
| نبود کلید | **PASS** — exit 1 + پیام راهنما، بدون هیچ تماس (T4b) |
| شکست Build / Timeout | **NOT VERIFIED** — مسیر کد: statusهای `*_failed` ⇒ die با راهنمای داشبورد؛ timeout پس از ۳۶۰۰s ⇒ die (سرویسِ جدیدِ ساخته‌شده باقی می‌ماند — doctrine: اسکریپت هرگز چیزی حتی ساخت خودش را حذف نمی‌کند؛ rollback = حذف دستی از داشبورد) |
| تغییر سرویس‌های موجود در هیچ سناریو | **PASS** — ماتریس §۳: هیچ مسیر کدی به سرویس دیگری نمی‌رسد |

## ۷. رأی نهایی: **BLOCKED** (تا اعمال پچ‌های F1/F1b/F2b/F3)

**چرا:** بند صریح §۴ («کلید در process list نباشد») در حال حاضر FAIL است — اگرچه شدت روی ماشین شخصی پایین است، طبق قاعدهٔ خودتان رأی نمی‌تواند APPROVED باشد. پچ‌ها کوچک‌اند (~۱۰ خط) و آماده‌اند؛ طبق §۸ این نوبت هیچ فایلی ویرایش/کامیت نشد.

**مسیر خروج از BLOCKED (یکی از دو):**
1. «پچ‌ها را اعمال کن» → پنج پچ (F1، F1b، F2b، F3، F4) اعمال + re-hash + re-audit سریع (همین چک‌لیست) + dry-run مجدد ⇒ سپس APPROVED و اجرای مسیر A.
2. ریسک F1 را صراحتاً بپذیرید (ماشین شخصی تک‌کاربره؛ پنجرهٔ visibility چندثانیه‌ای در هر فراخوانی) → در گزارش ثبت و APPROVED-as-is با استثنای مستند.

**NOT VERIFIED پس از هر حالت (نیازمند Render واقعی):** رفتار زندهٔ سقف فری/کارت، پشتیبانی PATCH env-vars، نبود commit هدف، شکست build/timeout، smoke و battery روی دامنهٔ واقعی — همگی بلافاصله پس از deploy اول با همین کیت آزمون می‌شوند.

---

## ضمیمه — محتوای کامل و بایت‌به‌بایت سه اسکریپت

(در ادامهٔ همین فایل، با `cat` از خود فایل‌ها چسبانده شده — بدون هیچ دست‌کاری.)

### ضمیمهٔ الف — render-create-staging.sh (بایت‌به‌بایت)
```bash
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
```

### ضمیمهٔ ب — render-security-battery.sh (بایت‌به‌بایت)
```bash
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
```

### ضمیمهٔ ج — staging-smoke.sh (بایت‌به‌بایت)
```bash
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
AJ=$(mktemp)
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
```

### ضمیمهٔ د — هش‌ها (خروجی خام sha256sum، ۲۰۲۶-۱۲-۰۶)
```
1b4a3d43b2a3171f31df756b734085f53cb9c7a82f8604826ba05ecf37959f29  releases/nimkat-v1.10.0-rc.1/render-create-staging.sh
e9966eb70de1124f88b09e76a82cd587fe9dc31b8457cea9d8ab58b95fff77a9  releases/nimkat-v1.10.0-rc.1/render-security-battery.sh
b549db12ca4094116aaf841ef124879bd1178406f05cd355d56f4d890638a194  releases/nimkat-v1.10.0-rc.1/staging-smoke.sh
```

---

## پیوست ه — گزارش اعمال پچ‌های امنیتی و نتایج تست‌های اجباری (2026-12-06، پس از مجوز مالک)

**مجوز:** مالک گزینهٔ ۱ را تأیید کرد (هر پنج اصلاح). محدوده: فقط فایل‌های کیت اجرا و مستندات مرتبط؛ بدون هیچ فراخوانی Render، بدون ساخت سرویس، بدون Secret واقعی، بدون tag، بدون push به main.

### ه.۱ پچ‌های اعمال‌شده

| ID | پچ | محل |
|---|---|---|
| F1 | کلید فقط در فایل موقت ۰۶۰۰ → `curl -H @"$AUTHF"`؛ صفر بسط argv؛ هرگز در process list | `render-create-staging.sh` (بخش Secret hygiene + `rapi_soft`) |
| F1b | redactor تقویتی: `rnd_[A-Za-z0-9_.-]+` کامل، `Bearer …`، `RENDER_API_KEY=…` | همان فایل، `redact()` |
| F2b | `env_set()`: PATCH اول، fallback واقعی PUT؛ کد مرده حذف؛ هر دو مسیر mock-test شد | Phase 2 |
| F2c | **کشف و رفع باگ نهفتهٔ بحرانی:** `RAPI_CODE` داخل command substitution (subshell) ست می‌شد و به والد propagate نمی‌شد → `rapi()` پس از **اولین فراخوانی موفق** با `set -eu` کرش می‌کرد (تا امروز فایر نشده بود چون فقط dry-run و مسیر بلاک‌شده اجرا شده بود). plumbing وضعیت HTTP به فایل موقت ۰۶۰۰ (`$CODEF`) منتقل شد + helper جدید `rapi_code()` | `rapi_soft/rapi/rapi_code/create_service` |
| F3 | `trap EXIT` + `trap 'exit 130' INT` + `trap 'exit 143' TERM` در هر سه اسکریپت برای پاک‌سازی فایل‌های موقت (auth/header/code/cookie-jar) در خروج موفق، شکست فرمان و سیگنال | هر سه اسکریپت |
| F4 | workflow آرتیفکت: `shell: bash` + `set -o pipefail` در step | `staging-deploy.workflow.yml` |

**Test hooks جدید (فقط برای تست آفلاین — پیش‌فرض production دست‌نخورده):** `NIMKAT_RENDER_API_BASE` (پیش‌فرض `https://api.render.com/v1`) و `NIMKAT_HEALTH_WAIT_SEC` (پیش‌فرض 10).

### ه.۲ نتایج تست‌های اجباری (بدون هیچ کلید واقعی — کلید جعلی `rnd_faketoken…`)

**تست‌های واحد (استخراج verbatim توابع از اسکریپت پچ‌شده + Mock API محلی): 19/19 PASS** — شامل:
- Redactor با ۴ الگو (استاندارد، underscore-دار = همان نشتی T5 قبلی، KEY=، Bare-Bearer) → همگی REDACTED؛ تست مسیر خطای واقعی: بدنهٔ 500 حاوی توکن درزکن → در لاگ فقط `…REDACTED` (صفر نشتی).
- **F2c اثبات رفع:** `rapi` روی HTTP 200 بدنه را برمی‌گرداند و exit 0 — کدِ قدیمی دقیقاً در همین تست کرش می‌کرد.
- F2b: PATCH 200 → فقط PATCH؛ PATCH 405 → PUT fallback موفق؛ هر دو fail → exit 1 با پیام FATAL.

**Full-flow (کل اسکریپت مقابل Mock در ۵ سناریو): 30/30 PASS** — شامل:
- **P0 کنترل معکوس (اعتبارسنجی detector):** یک curl با هدر inline → توکن **۱۲ بار** در `/proc/*/cmdline` دیده شد ⇒ تستِ «نبودن» معنادار است.
- **P1 full-flow سالم:** ۱۰ فراخوانی API — ۱۰۰٪ با احراز از فایل ۰۶۰۰ (`authLen` دقیق)؛ **صفر** رخداد توکن در snapshot کامل process list؛ payload ساخت دقیقاً §۳.ب (free، autoDeploy=no، branch، rootDir، build، start، بدون disk/healthCheckPath-حذف‌نشده)؛ deploy با `commitId` دقیقاً `56ac3d8…`؛ لغو auto-deploy غیرپین‌شده؛ **هر ۴ فراخوانی جهش فقط روی سرویس جدید `srv_stg123`**؛ خروج در health (mock دامنهٔ واقعی ندارد) با exit 1 fail-closed؛ TMPDIR پس از شکست خالی.
- **P2:** مسیر PUT fallback در full-flow کامل (PATCH 405 → PUT 200).
- **P3:** خطای API (500 با توکن درزکن در بدنه) → توقف در همان فراخوانی اول (بدون هیچ جهش بعدی)، لاگ redact‌شده، TMPDIR خالی.
- **P4 سیگنال:** حین انتظار deploy (`build_in_progress`) → `SIGTERM` → **exit 143**، TMPDIR خالی (trap chain کار می‌کند).
- **P5 باتری مقابل هدف مرده:** `PASS=1 FAIL=7 BLOCKED=2` — هیچ PASS کاذب (فقط T9 «بک‌اند از بیرون در دسترس نیست» که ماهیتاً روی هدف مرده هم درست است).
- **P6 smoke مقابل هدف مرده:** FATAL exit 2 + TMPDIR خالی.
- **P7 pipefail:** با pipefail rc=1، بدون آن rc=0 ⇒ F4 معنادار؛ workflow آرتیفکت `shell: bash` + `set -o pipefail` دارد (رفتار زندهٔ Actions: NOT VERIFIED).

**Dry-run کامل پس از پچ:** PASS (exit 0، پلن و payloadهای هر دو فاز). **ممیزی مجدد سطح جهش:** همان ۱۲ فراخوانی بخش ۳ سند — صفر endpoint تغییردهندهٔ جدید؛ صفر DELETE/suspend؛ منطق هم‌نامی همان jq خود اسکریپت (تست مجدد ✓).

### ه.۳ SHA-256 جدید (محتوای نهایی پچ‌شده — هش‌های بخش ۱ این سند obsolete)

| فایل | SHA-256 |
|---|---|
| `render-create-staging.sh` | `425114416e52149f47bac9745e06323b5fb4921f739ad27231b701626c13f4d9` |
| `render-security-battery.sh` | `7e48dc8027581bb5abcc2c2cf810141377598fcaf545c3e3e06d56048298986e` |
| `staging-smoke.sh` | `61dea04ef98cbe60d14125e6cae161d512575318d582be6f22539c05c907dacf` |

### ه.۴ NOT VERIFIED (نیازمند Render واقعی — بلافاصله پس از deploy اول آزمون می‌شود)

رفتار زندهٔ فری‌تیر/کارت؛ پشتیبانی PATCH واقعی env-vars؛ سناریوی commit هدف ناموجود؛ شکست build/timeout واقعی؛ smoke و battery روی دامنهٔ واقعی Render (شامل edge-mode اثباتی T5/T6).

### ه.۵ رأی نهایی

**`APPROVED FOR MANUAL EXECUTION`** — F1 و F1b رفع و اثبات شدند (اثبات با کنترل معکوس)، همهٔ موارد امنیتی سبز. این رأی فقط مجوز اجرای دستی مسیر A است؛ **اجرا نیازمند go جداگانهٔ مالک است** و staging فقط پس از سبزی آزمون‌های واقعی «تأییدشده» اعلام می‌شود.
