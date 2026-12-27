# STAGE 5 — Nimchat Contract Verification

Scope: backend contracts, backend tests, and frontend wiring. **No browser acceptance** (BLOCKED, see STAGE5-FINAL-VERDICT.md). Classification vocabulary: IMPLEMENTED AND TESTED / IMPLEMENTED BUT UNTESTED / MISSING BACKEND / MISSING FRONTEND / PRODUCT DECISION REQUIRED.

Backend chat routes registered (from `backend/src/modules/chat/index.js` and `backend/src/modules/club/index.js`): `GET /api/chats`, `GET /api/chats/:id`, `POST /api/chats/:id/join|leave|messages|read|typing|invitation`, `POST /api/chats/:id/messages/:messageId/report`, `PUT /api/chats/:id/settings`, `DELETE /api/chats/:id/messages/:messageId`, `POST /api/chats/:room/messages/:id/like` (club module), admin `GET|POST /api/admin/chat/rooms`, `…/invitations`, `…/members/:uid/remove`, `GET /api/admin/chat/reports|moderation`, `POST …/reports/:id/resolve`, `PUT /api/admin/chat/moderation`.

| # | Contract item | Backend | Frontend | Evidence | Classification |
|---|---|---|---|---|---|
| 1 | Like endpoint | `POST /api/chats/:room/messages/:id/like` (club/index.js:80) | `Chat.jsx:575` posts `{liked}` | `club.test.js:92` — member-only, non-self, unique, disallowed when room closed. Frontend body shape not checked against handler. | **IMPLEMENTED AND TESTED** (backend). Frontend body shape unverified. |
| 2 | Reporting | `POST …/messages/:messageId/report`; reason 3–1000 chars | `Chat.jsx:241` | `services.test.js:257` (admin-only review, audited, idempotent); `product-recovery.test.js:215` (report submission) | **IMPLEMENTED AND TESTED** |
| 3 | Moderation (admin) | `GET /api/admin/chat/reports|moderation`, `POST …/reports/:id/resolve` (`dismissed|removed`, note ≥10), `PUT …/moderation` (version-checked, ≤200 words) | `ChatAdmin.jsx` (20 lines) | `services.test.js:257`; removed text hidden from members | **IMPLEMENTED AND TESTED** (backend). Admin UI is a thin wrapper, unverified in browser. |
| 4 | Group info sidebar | `PUT /api/chats/:id/settings` (room notification settings) | `Chat.jsx:212` | `product-recovery.test.js:215` (persisted room notification settings) | **IMPLEMENTED BUT UNTESTED** for sidebar UI; settings persistence is tested backend-side. |
| 5 | Group materials | **No group-materials endpoint.** Attachment picker reads `GET /api/materials/mine` (the user's own materials). | `Chat.jsx:312` | — | **MISSING BACKEND** (group-shared materials). |
| 6 | Class-linked group labels | No explicit class-label field on chat rooms was found. Rescheduling updates room expiry atomically. | Not verified | `services.test.js:279` (reschedule updates chat expiry) | **IMPLEMENTED BUT UNTESTED** (label); expiry linkage tested. |
| 7 | Parent restrictions | Access by room membership only; no parent-specific chat scope. Family permissions are reports-only. | Not verified | `services.test.js:362` (reports-only family permission never discloses chat) | **PRODUCT DECISION REQUIRED** — whether parents may join chats at all. |
| 8 | Admin group management | `POST /api/admin/chat/rooms`, invitations, revoke, remove member | `ChatAdmin.jsx` | `services.test.js:329` (revocation blocks later acceptance; removal revokes access immediately); stage4 test (admin-only creation) | **IMPLEMENTED AND TESTED** (backend) |
| 9 | Read / unread and notifications | `POST /api/chats/:id/read` | `Chat.jsx:106` | `services.test.js:260` (repeated read markers cannot trigger SSE loops; cursor pages without duplicates) | **IMPLEMENTED AND TESTED** (backend). Unread badge in UI: not verified. |
| 10 | Duplicate-send idempotency | `POST …/messages` idempotent on `clientId`; 409 on text mismatch | `Chat.jsx:193` | `services.test.js:79`; stage4 test (idempotent send) | **IMPLEMENTED AND TESTED** |
| 11 | Attachment ownership | No chat-attachment data model; the chat has no attachment table. Text markup is parsed client-side. | Client-side parsing only | — | **PRODUCT DECISION REQUIRED** (chat attachments) and **MISSING BACKEND** |
| 12 | Attachment download authorization | Material downloads reauthorize every request (`GET /api/materials/:id/download`); scan before publication | Materials pages | `services.test.js:369`, `:378` (scan fails closed, reauthorization) | **IMPLEMENTED AND TESTED** for materials. Does not apply to chat attachments (none exist). |
| 13 | Typing indicator | `POST …/typing` | `Chat.jsx:640` | Not directly tested | **IMPLEMENTED BUT UNTESTED** |
| 14 | Message delete | `DELETE …/messages/:id` (sender within 10 min, or admin) | `Chat.jsx:258` | Covered indirectly by moderation test | **IMPLEMENTED BUT UNTESTED** (10-minute window not asserted) |
| 15 | Membership gating | `roomFor` returns 404 for non-members; member lists omit phone numbers | `Chat.jsx` | stage4 test (membership, no phone) | **IMPLEMENTED AND TESTED** |
| 16 | Send rate limit | 60 messages/min per user | — | Not directly tested | **IMPLEMENTED BUT UNTESTED** |

## Summary
- Implemented and tested: 1, 2, 3, 8, 9, 10, 12, 15 (backend contracts).
- Implemented but untested: 4, 6, 13, 14, 16, and the like frontend body shape.
- Missing backend: 5 (group materials), 11 (chat attachments model).
- Product decision required: 7 (parent chat scope), 11 (attachment model).
- No Nimchat frontend screen has been browser-verified (BLOCKED).

## Claims not made
- No "attachments are validated" claim: chat send does not run the malware scanner. Stage 4 noted this; still true.
- No group-materials feature is claimed.
