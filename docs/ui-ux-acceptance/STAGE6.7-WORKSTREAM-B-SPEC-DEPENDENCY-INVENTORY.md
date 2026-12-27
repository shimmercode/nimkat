# STAGE 6.7 — Workstream B: Spec Dependency Inventory

Read-only. Output: `evidence-stage6.7/spec-inventory-output.txt` (run from the Stage 6.6 owner-decision folder, exit 0). **No spec file was modified.**

## Status
- Inventory of the four teacher-dependent specs: **inspected-only** (current).
- Re-pointing the specs to the non-demo fixture: **not-run** (awaits owner authorization).
- Playwright suite: `npx playwright test --list` → 51 tests in 11 files, exit 0 (**listed only, not executed**).

## Dependencies by spec
| Spec | Fixed IDs / values | Login / mobile | Notes |
|---|---|---|---|
| `zz-operations.spec.ts` | teacher 1 (`approved` lookup, else creates teacher and approves with `teacherId:1`), class via `teacher_id===1`, `/teachers/1` | admin `09120000000`; student random; teacher random | Approval path with `teacherId:1` is incompatible with HIDE for demo IDs; needs the non-demo fixture. Mutates club config and agreement; restored in `finally`. |
| `remaining-flows.spec.ts` | class 5 (owner by teacher 5 in seed), coupon quote assertions (400 teacher-held, 401 guest, 1000 `coupon_off` on class 5) | — | Class 5 is a seeded class of a demo teacher; hidden under HIDE. Assertions must not be edited without owner authorization. |
| `page-editor.spec.ts` | classes 5 (×2), teachers 1 (×2) and 2 (×1) (`/teachers/1`, `/teachers/2`, `/classes/5`) | admin `09120000000`; test-only mobile `09123334455` (line 83) | Unseeded mobile is created as a student on first OTP login (Stage 6.6 probe); no seeding needed. Teacher-dependent assertions remain under HIDE. |
| `zz-next-modules.spec.ts` | teacher 1 (`/teachers/1`) | admin `09120000000` | 22 lines; hidden under HIDE for demo teacher 1. |

## Authorization needed before any spec change
Re-pointing a spec to the fixture changes assertions and IDs, which the directive keeps off-limits without owner authorization. Owner must approve that step, after which the change must be run in a browser (Workstream C) to count as E2E evidence. Until then, no spec result can be reported as passing.

## Also noted (inspected-only, not in scope)
- `frontend/src/views/ClassesSearch.jsx` line 37: fallback `teacherId: t.id || c.teacher_id || 1`. Flagged for owner awareness only; not changed.
