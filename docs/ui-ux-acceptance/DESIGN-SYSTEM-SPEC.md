# Design System Spec — internal UI kit (as implemented)

Authority: `frontend/src/styles/global.css` `:root` tokens (existing, unchanged). The kit builds on them; it does not replace them.

## Tokens (from global.css, verified)
- Brand: `--primary #0a6847`, `--primary-900 #053d29`, `--secondary #21a878`, `--secondary-50 #e3f4ec`.
- Accent: `--accent #f28a3d`, `--accent-600 #d9772f`, `--accent-800 #9c4f14`, `--accent-50 #fdeee2`.
- Neutrals: `--n50 #f3f6f4`, `--n70 #edf1ef`, `--n200 #d9e1de`, `--n500 #89938f`, `--n700 #46514d`, `--n900 #17211e`.
- Error: `--error #b42a48`, `--error-50 #fde1e7`.
- Semantic: `--bg`, `--card`, `--border`, `--ink`, `--muted`, `--placeholder`.
- Radii: `--r-sm 8`, `--r-md 12`, `--r-lg 16`, `--r-xl 24`, `--r-2xl 32`.
- Shadows: `--shadow-sm/md/lg`, `--shadow-orange`, `--shadow-green`.
- Typography: Yekan Bakh via existing `fonts.css`; classes `t-display`…`t-caption`.

## Implemented kit (`frontend/src/components/ui/`)
- `kit.css` — all classes prefixed `nk-`: layout (`nk-page`, `nk-row`, `nk-grid`), card, stat, page header, crumbs, badge, states, table (`nk-table-wrap` horizontal scroll), tabs, modal, drawer, form fields, avatar, chat bubbles (`nk-chat-list`, `nk-msg`), helpers (`nk-truncate`, `nk-meta`). Uses logical properties (`inline-start/end`) for RTL. Includes responsive and reduced-motion rules.
- Primitives (`index.js` barrel): `Card/CardHead/CardBody`, `StatCard`, `Badge` (tones neutral/success/warning/danger/info/accent/outline, `dot`), `Button` (variants primary/outline/outline-green/soft/ghost/danger; sizes sm/md/lg; `to`/`href`/button; `loading`; icon left/right), `PageHeader`, `Breadcrumbs`, `LoadingState/EmptyState/ErrorState`, `Field/Input/Textarea/Select` (label, required, hint, error, `aria-invalid`), `Modal/Drawer` (Esc, overlay click, focus first control, body scroll lock), `Tabs`, `Avatar`.

## Known gaps in the spec (not yet done)
- Existing views (Calendar, Chat, Finance, Materials, Commerce, admin pages, etc.) still use legacy `p-card`/`panel-*` classes and inline styles. They were NOT migrated to the kit. Migration is incremental; no page was rewritten wholesale.
- Dark mode, motion tokens, and z-index layers are not centralized as new tokens. Modal uses existing inline z-index; a z-index scale is still to be added.
- Focus ring: relies on the browser default plus existing global rules; a dedicated `:focus-visible` token is not defined.
- Breakpoint tokens are not extracted; `responsive.css` and `kit.css` use literal media queries.
- Bundle impact: kit.css is imported in the root layout (~11.7 KB raw) and therefore loads on every route. Consider route-scoped import.

## Consistency rule for new code
Use `nk-` classes and kit primitives; do not add new inline colors. Use `faNum`/`faPrice` for Persian digits and currency.
