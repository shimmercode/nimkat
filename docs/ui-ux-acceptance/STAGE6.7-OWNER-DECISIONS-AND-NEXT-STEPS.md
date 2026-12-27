# STAGE 6.7 — Owner Decisions and Next Steps

Stage 7 remains paused until the owner approves the Stage 6.7 outcome.

| ID | Decision needed | Why | Status |
|---|---|---|---|
| D1 | F2: is the frozen bundle a historical snapshot, or still an intended delivery/installation artifact? | Bundle lacks the Stage 6.4 gate; 16 backend entries differ; release workflow references it. | awaiting-owner-evidence |
| D2 | Authorize re-pointing the four specs (`zz-operations`, `remaining-flows`, `page-editor`, `zz-next-modules`) to the non-demo fixture. | Assertions and IDs change; required before any spec can pass under HIDE. | not-run (awaiting owner) |
| D3 | Browser: approve a specific browser build and its source for installation, plus the runtime to use. | No browser present; download is forbidden without explicit approval. | blocked (awaiting owner) |
| D4 | Production `NODE_ENV`: provide one sanitized line (see request). | Production gate not verified. | awaiting-owner-evidence |
| D5 | Approve correcting the seven documents listed in the preservation report that call the bundle synchronized or source of truth. | Inaccurate per F2; not edited in this stage. | awaiting-owner-evidence |
| D6 | Acknowledge fixed fixture IDs 9101/9102 (disposable DB, guarded), not first-ID or demo IDs. | Disclosed deviation from "no hardcoded first-ID" wording. | awaiting-owner-evidence |
| D7 | Awareness: `frontend/src/views/ClassesSearch.jsx` line 37 fallback `\|\| 1`. | Out of scope; flagged only. | awaiting-owner-evidence |

## Next steps (after owner answers)
1. If D2 and D3 approved: re-point the specs in a separate, authorized stage; run them in an authorized browser; record real E2E results.
2. If D1: decide the bundle's status; only then consider any sync or report action.
3. If D4: record the sanitized value and update the production gate status.
