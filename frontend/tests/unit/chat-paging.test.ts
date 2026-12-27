import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, mergeMessages, prependOlder } from '../../src/views/panel/chatPaging.js';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ id: from + i, text: `m${from + i}` }));
const page = (all: { id: number }[], before?: number) => {
  const eligible = all.filter((m) => before === undefined || m.id < before);
  return eligible.slice(-PAGE_SIZE);
};

describe('chat message paging', () => {
  it('loads 130 posts across three pages in order without duplicates', () => {
    const all = range(1, 130);
    let shown = page(all);
    expect(shown.length).toBe(PAGE_SIZE);
    const older1 = page(all, shown[0].id);
    shown = prependOlder(shown, older1);
    const older2 = page(all, shown[0].id);
    shown = prependOlder(shown, older2);
    expect(shown.map((m) => m.id)).toEqual(all.map((m) => m.id));
    expect(new Set(shown.map((m) => m.id)).size).toBe(130);
    expect(older2.length).toBe(30);
  });

  it('a repeated older request does not duplicate or reorder posts', () => {
    const all = range(1, 80);
    const shown = page(all);
    const older = page(all, shown[0].id);
    const once = prependOlder(shown, older);
    const twice = prependOlder(once, older);
    expect(twice.map((m) => m.id)).toEqual(all.map((m) => m.id));
  });

  it('a refresh keeps older pages that were already loaded', () => {
    const all = range(1, 120);
    let shown = page(all);
    shown = prependOlder(shown, page(all, shown[0].id));
    const newerArrived = [...all, { id: 121, text: 'm121' }];
    const fresh = page(newerArrived);
    const merged = mergeMessages(shown, fresh);
    // Two pages were loaded (21..120); the refresh adds 121 and keeps everything already loaded.
    expect(merged.map((m) => m.id)).toEqual(range(21, 121).map((m) => m.id));
  });

  it('an empty older page changes nothing', () => {
    const shown = range(1, 5);
    expect(prependOlder(shown, [])).toEqual(shown);
  });
});
