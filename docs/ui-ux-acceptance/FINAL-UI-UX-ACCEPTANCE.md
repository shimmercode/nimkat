> **اصلاح وضعیت — ۲۰۲۶-۱۲-۲۷ (Stage 6.7 Continuation)**
> `releases/nimkat-final-release/` یک **آرشیو تاریخی و منجمد** است و **منبع معتبر تحویل آینده نیست**. ادعای «همگام ۱:۱ با ریشهٔ مخزن» در این سند **برای وضعیت فعلی نادرست است**: در بررسی ۲۰۲۶-۱۲-۲۷ شانزده ورودی بک‌اند متفاوت بود و `backend/src/runtime-env.js` (دروازهٔ محیط تولید Stage 6.4) در آن وجود نداشت.
> از این بسته نباید برای نصب یا انتشار تولید استفاده شود. تحویل آینده باید از منبع فعلی تأییدشدهٔ مالک، پس از پذیرش نهایی، ساخته شود و نیازمند ساخت مستقل، مانیفست، بررسی امنیتی و تأیید پذیرش باشد.
> *English:* The `releases/nimkat-final-release/` bundle is a frozen historical archive, not the authoritative delivery source; it is not 1:1 synchronized with the repository root and must not be used for a new production release. The text below is historical and is preserved unchanged.

# Final UI/UX Acceptance

**Verdict: NOT ACCEPTED — REQUIRED WORK AND VERIFICATION REMAIN.**
(Mission rule: do not report 100% acceptance while routes remain unreviewed or unverified.)

## Counts
- Total discovered internal routes: **42** (student 16, teacher 9, parent 3, admin 12, editor 2). See INTERNAL-ROUTE-INVENTORY.md.
- Created this session: **5** routes (student/teacher/parent support, admin refunds, editor home).
- Admin routes placed in the new shared shell: **12**.
- PASS (functional, browser-verified): **0**.
- FAIL: **2** (student and teacher dashboards with mock data) + 4 unbuilt backend-backed features (teacher reviews reply; parent finance/friendly/shop).
- BLOCKED: **40** (browser or review depth not completed).

## Coverage by role
- Student: 16 routes; 1 new; 1 FAIL; 15 BLOCKED.
- Teacher: 9 routes; 1 new; 1 FAIL; 8 BLOCKED. Plus a missing reviews-reply feature.
- Parent: 3 routes; 1 new; 3 BLOCKED. Plus missing finance/friendly/shop UI.
- Admin: 12 routes; 1 new; 12 BLOCKED (all now in shared shell).
- Editor: 2 routes; 1 new; 2 BLOCKED.

## Design system
- Kit implemented (tokens from existing global.css; nk- classes; 13 primitives). Existing views not yet migrated. See DESIGN-SYSTEM-SPEC.md.

## Functional journeys
- None executed in a browser. See FUNCTIONAL-JOURNEY-RESULTS.md.

## Responsive, accessibility, visual
- Not verified. Browser unavailable. See RESPONSIVE-ACCESSIBILITY-REPORT.md and VISUAL-QA-REPORT.md.

## Security and privacy
- No backend code changed. Auth, refunds ledger, role checks: code-read only in this session.
- CSP nonce: not found in code (contrary to mission claim). Not fixed.
- Next.js 16.4.2 flagged by npm audit. Not fixed.

## Performance
- kit.css adds ~11.7 KB raw CSS to every route. Not measured against budget.

## Build and tests
- tsc PASS, vitest 24/24 PASS, next build PASS. Backend tests not run. Playwright BLOCKED.

## Remaining risks
- Mock data presented as real on dashboards.
- Admin shell may double containers on migrated pages.
- Unverified visuals on mobile.

## Exact owner actions
1. Approve Next.js upgrade to ≥16.5.3 (fixes npm-audit moderate advisories).
2. Decide the CSP/nonce design; supply the missing security report folders or confirm they never existed.
3. Provide a Chromium binary or an allowed download host so Playwright journeys and screenshots can run.
4. Decide whether parents see finance/friendly/shop; approve teacher reviews-reply page.
5. ~~Confirm the source of truth between `frontend/` and `releases/nimkat-final-release/`.~~ **پاسخ (تصمیم مالک D1):** منبع معتبر ریشهٔ مخزن است؛ `releases/nimkat-final-release/` آرشیو تاریخی منجمد است و منبع تحویل نیست.
6. Provide the release scripts (`render-deploy-main.sh`, `verify-release-source.cjs`) if release-source review is required.
