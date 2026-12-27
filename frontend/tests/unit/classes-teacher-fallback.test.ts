// Stage 6.7 closure: ClassesSearch must never attach a class to demo teacher 1 when the API
// gives no valid teacher id, and must not expose a profile link for such classes.
// Pure mapping + source checks only (no browser). Real HTTP/browser behaviour is tracked separately.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicTeacherId } from '../../src/utils/teacher-link.js';
import { mapApiClass } from '../../src/views/ClassesSearch.jsx';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const base = { id: 42, title: 'فیزیک', kind: 'group', mode: 'آنلاین', subject: 'فیزیک', grade: 'یازدهم' };

describe('publicTeacherId', () => {
  it('accepts positive integers and digit strings only', () => {
    expect(publicTeacherId(7)).toBe(7);
    expect(publicTeacherId('12')).toBe(12);
  });
  it('rejects null, undefined, zero, negatives, fractions, NaN, text and unsafe numbers', () => {
    for (const v of [null, undefined, 0, -3, 1.5, NaN, Infinity, '', '0', 'abc', '1e3', ' ', 2 ** 60]) {
      expect(publicTeacherId(v), String(v)).toBeNull();
    }
  });
});

describe('mapApiClass teacher attribution', () => {
  it('keeps a valid approved teacher id from the teacher object', () => {
    expect(mapApiClass({ ...base, teacher_id: 9, teacher: { id: 9, name: 'نام نمونه' } }).teacherId).toBe(9);
  });
  it('keeps a valid teacher_id when there is no teacher object', () => {
    expect(mapApiClass({ ...base, teacher_id: 9 }).teacherId).toBe(9);
  });
  it('teacher_id = null yields no teacher id and never demo teacher 1', () => {
    const c = mapApiClass({ ...base, teacher_id: null });
    expect(c.teacherId).toBeNull();
    expect(c.teacherId).not.toBe(1);
    expect(c.teacher).toBe('مدرس'); // generic label only; no invented name, image, rating or profile
  });
  it('missing teacher data yields no teacher id', () => {
    expect(mapApiClass({ ...base }).teacherId).toBeNull();
  });
  it('invalid teacher ids are never mapped to teacher 1', () => {
    for (const bad of [0, -1, 'abc', 1.5]) {
      expect(mapApiClass({ ...base, teacher_id: bad, teacher: { id: bad, name: 'x' } }).teacherId).toBeNull();
    }
  });
  it('does not invent teacher identity fields for an unattributed class', () => {
    const c = mapApiClass({ ...base, teacher_id: null });
    expect(c.teacherGender).toBeUndefined();
    expect(c.badges).toEqual([]);
    expect(c.level).toBe('متخصص'); // existing generic level label, unchanged behaviour
  });
});

describe('ClassesSearch.jsx source guards', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/views/ClassesSearch.jsx'), 'utf8');
  it('contains no teacher id default of 1 for links or mapping', () => {
    expect(src).not.toMatch(/teacherId\s*\|\|\s*1/);
    expect(src).not.toMatch(/teacher_id\s*\|\|\s*1/);
    expect(src).not.toMatch(/\bs\.id\s*\|\|\s*1/);
    expect(src).not.toMatch(/t\.id\s*\|\|/);
  });
  it('gates every teacher profile link on a valid id', () => {
    const links = src.match(/to=\{`\/teachers\/[^`]*`\}/g) || [];
    expect(links.length).toBe(4);
    for (const l of links) expect(l).not.toMatch(/\|\|/);
  });
});
