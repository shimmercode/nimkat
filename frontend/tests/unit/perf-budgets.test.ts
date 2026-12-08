import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * M33 — Performance regression budgets (phase 8).
 *
 * Values are derived from the measured baseline/after state of mission 33
 * (see perf/baseline.json + perf/measure.mjs) with ~10% headroom so ordinary
 * changes pass but a heavy addition (new font weight, fat image, extra CSS
 * bundle, chunk blow-up) fails fast in `npm test` without needing a browser.
 *
 * JS/CSS budgets read the build output when `.next` exists (build runs in the
 * suite chain); they are skipped — not failed — when no build is present so
 * `vitest` alone stays green on a clean checkout.
 */

const root = path.resolve(__dirname, '../..');

function dirBytes(dir: string): { bytes: number; files: number } {
  if (!fs.existsSync(dir)) return { bytes: 0, files: 0 };
  let bytes = 0;
  let files = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = dirBytes(p);
      bytes += sub.bytes;
      files += sub.files;
    } else if (entry.isFile()) {
      bytes += fs.statSync(p).size;
      files += 1;
    }
  }
  return { bytes, files };
}

describe('performance budgets (M33)', () => {
  it('self-hosted fonts stay within budget (8 YekanBakh weights ≈ 256KB)', () => {
    const fonts = dirBytes(path.join(root, 'public/fonts'));
    expect(fonts.files).toBeLessThanOrEqual(10); // adding faces is a deliberate act
    expect(fonts.bytes).toBeLessThanOrEqual(265_000);
  });

  it('public images stay within budget', () => {
    const images = dirBytes(path.join(root, 'public/images'));
    expect(images.bytes).toBeLessThanOrEqual(260_000);
  });

  it('public icons stay within budget', () => {
    const icons = dirBytes(path.join(root, 'public/icons'));
    expect(icons.bytes).toBeLessThanOrEqual(25_000);
  });

  it('service worker stays small', () => {
    const sw = path.join(root, 'public/sw.js');
    expect(fs.statSync(sw).size).toBeLessThanOrEqual(6_000);
  });

  it('built JS chunks stay within budget (raw bytes)', () => {
    const chunks = path.join(root, '.next/static/chunks');
    if (!fs.existsSync(chunks)) return; // no build present — checked after `next build`
    const { bytes } = dirBytes(chunks);
    expect(bytes).toBeLessThanOrEqual(2_300_000);
  });

  it('built CSS stays within budget (single-digit file count)', () => {
    const cssDir = path.join(root, '.next/static/css');
    if (!fs.existsSync(cssDir)) return; // no build present
    const css = dirBytes(cssDir);
    expect(css.files).toBeLessThanOrEqual(5);
    expect(css.bytes).toBeLessThanOrEqual(260_000);
  });
});
