> **اصلاح وضعیت — ۲۰۲۶-۱۲-۲۷ (Stage 6.7 Continuation)**
> `releases/nimkat-final-release/` یک **آرشیو تاریخی و منجمد** است و **منبع معتبر تحویل آینده نیست**. ادعای «همگام ۱:۱ با ریشهٔ مخزن» در این سند **برای وضعیت فعلی نادرست است**: در بررسی ۲۰۲۶-۱۲-۲۷ شانزده ورودی بک‌اند متفاوت بود و `backend/src/runtime-env.js` (دروازهٔ محیط تولید Stage 6.4) در آن وجود نداشت.
> از این بسته نباید برای نصب یا انتشار تولید استفاده شود. تحویل آینده باید از منبع فعلی تأییدشدهٔ مالک، پس از پذیرش نهایی، ساخته شود و نیازمند ساخت مستقل، مانیفست، بررسی امنیتی و تأیید پذیرش باشد.
> *English:* The `releases/nimkat-final-release/` bundle is a frozen historical archive, not the authoritative delivery source; it is not 1:1 synchronized with the repository root and must not be used for a new production release. The text below is historical and is preserved unchanged.

# Nimkat — Master Repository Review (this session)

Branch: `arena/6dad5e75-nimkat` · Base: `4901124` (main) · Working tree at start: clean (`git status` empty).
Evidence labels used throughout:
- **[CODE]** verified by reading the current source in this session.
- **[TEST]** verified by an automated command run in this session (output logged in REGRESSION-RESULTS.md).
- **[REPORTED]** claimed by a previous agent / historical report; NOT independently verified.
- **[NOT VERIFIED]** not checked.
- **[BLOCKED]** prevented by environment or missing authorization.

## 1. Repository identity and baseline
- Repo `shimmercode/nimkat`, branch `arena/6dad5e75-nimkat`, HEAD `4901124` ("ci: add manual workflow to attach verified v1.10.0 assets"). [CODE]
- Baseline manifest: `docs/master-review/BASELINE-MANIFEST.sha256` — SHA-256 of 209 files under `frontend/src` and `backend/src`, written before any edit. [CODE]
- Manifest re-check after work: only two baseline files differ, both intentional: `frontend/src/app/layout.tsx` (added kit.css import) and `frontend/src/layouts/PanelLayout.jsx` (nav corrections). No baseline file was deleted. [TEST]
- Preservation: no git reset/clean/stash/checkout of user files. One `package-lock.json` change produced by `npm install` (a dropped `"peer": true` flag) was reverted with `git checkout` because it was not part of this work. [CODE]

## 2. Architecture (summary) [CODE]
- Frontend: Next.js App Router (`next` 16.4.2 per `frontend/package.json`), React 19, webpack build (`next build --webpack`). Route groups `(student)`, `(teacher)`, `(parent)`, `(admin)`, `(auth)`. Views in `frontend/src/views/**` are mostly `'use client'` components mounted by thin `page.tsx` files.
- Access control: `components/PageAccess.jsx` (client redirect) + server `requireRole` in backend. Client gating is UX only.
- API: same-origin cookie session; `api.js` sends `X-CSRF-Token`; `next.config.ts` rewrites `/api` to the backend.
- Backend: Express 5 (`backend/src/server.js`), better-sqlite3, modules under `backend/src/modules/*`.
- Refunds: `backend/src/modules/payments/refunds.js` (ledger-isolated). There is no `payments/routes.js`.
- Settings secrets: AES-256-GCM in `modules/settings/store.js`; `audit_events` table.

## 3. Security review matrix
| Area | Status | Evidence |
|---|---|---|
| Auth cookies (access/refresh/csrf), constant-time CSRF compare, partitioned cookies | [CODE] verified in code. Not exercised by test in this session. | `backend/src/modules/auth/*` |
| CSRF required on non-GET /api | [CODE] | auth middleware |
| Origin guard on state-changing /api (403 ORIGIN_REJECTED) | [CODE] | server.js |
| OTP rate limits (otp-ip 30/15m, otp-mobile 5/15m, verify-ip 60/15m) | [CODE] | auth module |
| Server-side role enforcement `requireRole` | [CODE] on the admin endpoints read (refunds, pages, support admin, reviews admin) | route files |
| Refund ledger isolation (escrow/user accounts), idempotent `request_key`, eligibility guards, audit | [CODE] | `payments/refunds.js` |
| Trusted proxy only when env set (`TRUST_PROXY`) | [CODE] `server.js` reads env; `.env.example` present. Variable names `TRUST_UPSTREAM_PROXY` / `TRUST_UPSTREAM_HOPS` from the mission were **not found** in the repo; the code uses `TRUST_PROXY`. | grep |
| Settings secret encryption AES-256-GCM, 64-hex key required in prod | [CODE] | `settings/store.js` |
| **CSP nonce / app-wide CSP header** (NIM-SEC claim) | **NOT FOUND — NOT FIXED / NOT VERIFIED.** No CSP or nonce in `backend/src`, `frontend/src`, `frontend/next.config.ts`, or `middleware.ts` (none exists). The only CSP string is `default-src 'none'; sandbox` on the material download response (`modules/education/materials.js`). | grep across repo |
| Prefetch / RSC auth | [CODE] client gate only; no `middleware.ts`. Server APIs enforce auth. Route-level RSC authorization NOT VERIFIED. | file tree |
| PII encryption, fail-closed decryption | [NOT VERIFIED] not reviewed this session | — |
| Legacy coupon restrictions, demo admin disabled | [NOT VERIFIED] | — |
| NIM-SEC-001..018, IND-ADV-001..004, V3-NEW-001..004 | **[REPORTED] only.** The referenced report folders (`docs/security-independent-review/`, `docs/security-remediation-v2/`, `docs/security-final-verification-v3/`) are **absent** from this checkout. Each item is recorded as NOT VERIFIED except the items marked [CODE] above. | `ls docs` |
| Dependency audit (frontend, prod deps) | [TEST] `npm audit --omit=dev`: **2 moderate** — `next` 16.0.0–16.4.4 (installed **16.4.2 is in range**) and `semver` 7.0.0–7.8.5. **NOT FIXED.** The mission names Next.js 16.5.3 or newer as the safe target. | npm audit |
| Backend dependency audit | [BLOCKED/NOT RUN] `backend/node_modules` not installed in this session. | — |

## 4. Performance review matrix
- `docs/performance-engineering/FINAL-PERFORMANCE-REPORT.md` is **absent** from this checkout. All performance claims in the mission (analytics query, FTS5, ETag/304, bundle budgets, font preload, route CSS splitting) are **[REPORTED] / NOT VERIFIED**.
- [CODE] Frontend CSS in production build: 3 CSS files, ~140 KB total (`next build` output). [TEST]
- [CODE] This session added `components/ui/kit.css` (11.7 KB raw, imported in root `layout.tsx`), so it is loaded on **every** route. This is a real, measured-by-size cost not yet compared with the budget. Action item: move kit.css to route-level imports or confirm it fits the CSS budget.
- [NOT VERIFIED] FTS5 search, admin analytics query plans, public ETag/304, image dimensions, font preloads, Cache-Control headers. Not re-measured.
- Private/financial responses: `Cache-Control: private, no-store` verified in code on material download only. [CODE]

## 5. Release-source and deployment review
- `releases/nimkat-final-release/` exists (a full copy of the app incl. `backend/`, `frontend/`, Dockerfiles, `nginx.conf`, `SHA256SUMS`, `.github/workflows/ci.yml`). [CODE]
- **Absent** from the checkout: `releases/nimkat-v1.10.0-rc.1/`, `render-deploy-main.sh`, `scripts/verify-release-source.cjs`. Therefore the question "could a release script select an old or vulnerable source" **cannot be answered from this checkout** — the script is not present. [CODE]
- `.github/workflows/attach-nimkat-release-assets.yml` exists (manual workflow). It was **not run**; no release or upload was performed (out of scope).
- Duplicated code: `releases/nimkat-final-release/frontend` and `backend` duplicate the main tree. Divergence risk; owner should confirm which tree is authoritative.
- No deployment, DNS, Render, or server change was made. [CODE — no such commands run]
- Docker/embedded backend paths: present (`releases/.../Dockerfile.*`, `docker-compose.yml`). [NOT VERIFIED] not built.

## 6. Existing test evidence and limitations
- Frontend unit tests (`vitest run`): **6 files, 24 tests, all passed** in this session. [TEST]
- Frontend typecheck (`tsc --noEmit`): **passed**. [TEST]
- Frontend production build (`next build --webpack`): **passed**, all new routes emitted. [TEST]
- Playwright E2E: **BLOCKED** — `npx playwright install chromium` failed (browser download host not in the allowed network list). [BLOCKED]
- Backend tests: [NOT RUN] `backend/node_modules` absent.
- Previous test-result documents (`docs/release/FINAL-TEST-RESULTS.md`, `releases/.../TEST_RESULTS.md`) are [REPORTED]. Not re-verified.

## 7. Outstanding technical blockers
1. Next.js 16.4.2 is flagged by npm audit (moderate) and is below the mission's 16.5.3 target. Upgrade needs owner approval (framework-level change; must re-run build and check CSP/rewrites).
2. No app-wide CSP / nonce is present in code. Security claim unverified; needs owner decision on implementation.
3. Security/performance evidence folders referenced by the mission are missing from this checkout.
4. Release script `render-deploy-main.sh` and `verify-release-source.cjs` are missing; release-source safety cannot be verified here.
5. StudentHome and TeacherHome dashboards still use hardcoded mock data (see ROLE-BASED-UI-AUDIT.md).
6. Browser E2E and visual QA are blocked (Chromium unavailable).
7. Teacher reviews-reply UI, parent finance/friendly/shop UI: backend exists, no page exists.

## 8. Risks introduced by this mission
- Admin shell now wraps 12 admin pages: pages that previously had their own `container`/header may show double containers or duplicate headers. Not visually verified.
- New pages call real APIs but were not exercised against a running backend. Error shapes assumed from `api.js` (`e.message`).
- kit.css is global: adds ~11.7 KB to every route's CSS.
- Nav change: 4 dead links removed (`/teacher/reviews`, `/parent/finance`, `/parent/friendly`, `/parent/shop`) and 2 repointed (`/teacher/classes`→`/teacher`, `/teacher/teaching`→`/teacher/application`). Dead links now fixed by new pages: `/panel/support`, `/teacher/support`, `/parent/support`, `/admin/refunds`, `/editor/home`. Bookmarks to removed links will 404.

## 9. Recommended next steps
1. Owner approval for Next.js upgrade to ≥16.5.3 and a verified CSP/nonce design.
2. Restore or supply the missing security, performance, and release-script folders so historical claims can be checked.
3. Install backend deps and run backend tests + authorization regression tests.
4. Provide a Chromium binary (or allow the Playwright CDN) to run browser journeys and visual QA.
5. Replace StudentHome/TeacherHome mock data with real API data or honest empty states.
6. Decide whether parents should see finance/friendly/shop; decide on a teacher reviews-reply page.
