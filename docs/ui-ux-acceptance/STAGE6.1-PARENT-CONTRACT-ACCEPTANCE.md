# Stage 6.1 — Parent Contract Acceptance

Contract (owner decision 6): the parent's own account is separate from child data. Child data requires an active authorized relationship with the matching scope. Ownership and scope are enforced per endpoint. Invitation tokens are not replayable. Revocation is immediate. No cross-parent access. No child is attached without consent.

## Routes reviewed (static inspection, all parent-reachable paths)

- `GET /api/family` (list links for the signed-in parent), `POST /api/family/accept` (`education/index.js`), revoke.
- `POST /api/family/invitations` (student-only, requires `consent: true`).
- `GET /api/parent/students/:id` (`requireRole('parent')`, 404 for children not linked to this parent).
- `GET /api/materials/sessions` and `GET /api/materials/:id/download` (`education/materials.js`, the `allowed()` helper): parent access requires an active link with the `files` scope for that child.
- Frontend consumers: `frontend/src/views/panel/Family.jsx`, `frontend/src/app/(parent)/parent/page.tsx`, `frontend/src/layouts/PanelLayout.jsx`. Reviewed statically only. No browser test.

## Automated tests

| Area | Test file | Result |
|---|---|---|
| Materials: linked parent with `files` scope reads the child material; the grant is per child and per scope | `stage6-parent-contract` | pass |
| Materials: reports-only grant cannot list or download | `stage6-parent-contract` | pass |
| Materials: parent with no link is refused; list empty | `stage6-parent-contract` | pass |
| Revocation: student revoking ends material access immediately | `stage6-parent-contract` | pass |
| Revocation: owner revoking a material removes it for parents immediately (approved owner passes the gate) | `stage6-parent-contract` | pass |
| Isolation: family lists and child details never cross parents (exact equality and 404 assertions) | `stage6-parent-contract` | pass |
| Invitation ownership: another student cannot revoke it | `stage6-parent-contract` | pass |
| Own account vs child data | `stage6-parent-contract` | pass |
| Invitation replay by a second parent: 409 | `stage6-parent` | pass |
| Student and teacher cannot accept invitations: 403 | `stage6-parent` | pass |
| Expired and revoked invitations: 409 | `stage6-parent` | pass |
| Parents cannot create invitations; no consent, no invitation (400) | `stage6-parent` | pass |

Full backend suite: 204/204.

## Gaps found and fixed

1. **Files-scope gap in material access (test-proven).** The `files`-scope check was verified by mutation: removing it in a copy made `stage6-parent-contract` "materials: a parent whose only grant is reports … cannot list or download" fail. The earlier unreconciled mutation result ("1 failing") was real. The earlier 0/8 run was a fixture error, now fixed (`base` is set before `signIn`). The suite passes 8/8 on the real code.
2. **Loose assertion.** The isolation check used a loose `||` assertion in an earlier draft. None remains; the current checks assert exact status and content.

No other gap was found in the parent routes. "No child attached without consent" and "revocation is immediate" are covered by `stage6-parent` and `stage6-parent-contract` respectively.

## Limitations

- Static review plus API tests only. Frontend consumers were not exercised in a browser; this is a required browser test not run in this stage.
- The invitation token format is checked (32 URL-safe characters), and the stored value is a digest. Rate limiting of acceptance attempts was not separately tested.

## Status

- Implemented: no code change was needed beyond the Stage 6.1 teacher gates. Parent contract verified by tests.
- Automated-test verified: yes. Runtime verified (API, in process): yes. Browser: not verified (blocked). Frontend: static only.
