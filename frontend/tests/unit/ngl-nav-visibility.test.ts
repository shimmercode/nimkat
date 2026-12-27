// Stage 6.3: rendered navigation for each role (static markup, no browser).
// Renders the real PanelLayout with the router and auth modules replaced by stubs, then checks the hrefs in the HTML.
// This verifies NAVIGATION VISIBILITY only. Backend authorization is verified in backend/tests/stage6-2-ngl-authorization.test.js.
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const state = vi.hoisted(() => ({ pathname: '/panel', user: null as null | { role: string } }));

vi.mock('../../src/routing/navigation', () => {
  const { createElement: h } = require('react');
  return {
    Link: ({ to, children, ...rest }: any) => h('a', { href: to, ...rest }, children),
    NavLink: ({ to, children, ...rest }: any) => h('a', { href: to, ...rest }, children),
    useLocation: () => ({ pathname: state.pathname }),
    useNavigate: () => () => {},
  };
});
vi.mock('../../src/auth.jsx', () => ({ useAuth: () => ({ user: state.user, logout: () => {} }) }));
vi.mock('../../src/api.js', () => ({ api: async () => ({}) }));

async function hrefsFor(path: string, role: string | null, propRole = '') {
  state.pathname = path;
  state.user = role ? { role } : null;
  const { default: PanelLayout } = await import('../../src/layouts/PanelLayout.jsx');
  const html = renderToStaticMarkup(createElement(PanelLayout as any, { role: propRole }, null));
  return [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
}

describe('NGL navigation visibility (rendered markup)', () => {
  it('student on the student menu sees /league and never /admin/games', async () => {
    const hrefs = await hrefsFor('/panel', 'student');
    expect(hrefs).toContain('/league');
    expect(hrefs).not.toContain('/admin/games');
  });

  it('admin on the admin menu sees /admin/games and never /league', async () => {
    const hrefs = await hrefsFor('/admin', 'admin');
    expect(hrefs).toContain('/admin/games');
    expect(hrefs).not.toContain('/league');
  });

  it('parent sees neither NGL entry', async () => {
    const hrefs = await hrefsFor('/parent', 'parent');
    expect(hrefs).not.toContain('/league');
    expect(hrefs).not.toContain('/admin/games');
  });

  it('teacher sees neither NGL entry', async () => {
    const hrefs = await hrefsFor('/teacher', 'teacher');
    expect(hrefs).not.toContain('/league');
    expect(hrefs).not.toContain('/admin/games');
  });

  it('unknown role on the student menu does not see /league', async () => {
    const hrefs = await hrefsFor('/panel', 'guest');
    expect(hrefs).not.toContain('/league');
  });

  it('a student who opens an admin URL does not receive the admin game item', async () => {
    const hrefs = await hrefsFor('/admin', 'student');
    expect(hrefs).not.toContain('/admin/games');
  });

  it('an admin on a non-admin path (student menu) does not get the student-only /league item', async () => {
    const hrefs = await hrefsFor('/panel', 'admin');
    expect(hrefs).not.toContain('/league');
  });

  it('signed-out visitor does not see either NGL entry', async () => {
    const hrefs = await hrefsFor('/panel', null);
    expect(hrefs).not.toContain('/league');
    expect(hrefs).not.toContain('/admin/games');
  });
});
