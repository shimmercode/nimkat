// Stage 6.4 (owner decision KEEP): the homepage static teacher content is approved as it is and must not be replaced
// or redesigned in this stage. This test pins the approved names, ratings and links by reading the source files.
// It proves presence of the approved static content only. The backend still hides the profiles behind those links
// (see backend/tests/stage6-4-legacy-hide.test.js); that is a separate, deliberate rule and is NOT bypassed here.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(resolve(here, '../../src', rel), 'utf8');

describe('homepage static teacher content (approved KEEP, Stage 6.4)', () => {
  const home = read('views/Home.jsx');
  const blocks = read('blocks/home-blocks-1.jsx');

  it('Home.jsx keeps the approved static teacher names and ratings', () => {
    expect(home).toContain("id: 1, name: 'سارا محمدی'");
    expect(home).toContain("rating: '۴٫۹'");
    expect(home).toContain("id: 2, name: 'امیر رضایی'");
    expect(home).toContain("rating: '۴٫۹۵'");
  });

  it('Home.jsx keeps the static teacher card rendering unchanged', () => {
    expect(home).toContain('<TeacherCard t={t} key={t.name} />');
    expect(home).toContain('TOP_TEACHERS.filter((t) => subject ===');
  });

  it('home-blocks-1.jsx keeps the approved static teacher links and names', () => {
    expect(blocks).toContain("href: '/teachers/1', name: 'سارا محمدی'");
    expect(blocks).toContain("href: '/teachers/2', name: 'امیر رضایی'");
    expect(blocks).toContain('<Link to={t.href || `/teachers/${t.id || 1}`}');
  });
});
