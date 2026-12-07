import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import kinksPkg from '@turf/kinks';
import areaPkg from '@turf/area';
import { makeProjection } from '../../src/utils/geo-projection.js';

/* اعتبارسنجی هندسهٔ نقشهٔ ایران — مأموریت نقشهٔ دقیق.
   منبع: Natural Earth (Public Domain) — pinهای blob در scripts/build-iran-geo.mjs.
   تست‌ها صرفاً «شمار استان» نیستند: صحت شکل، جایگاه جغرافیایی، مرزهای مشترک،
   نبود شکاف/هم‌پوشانی ساختاری (توپولوژی) و سازگاری projection بررسی می‌شود. */

const FIXTURE = JSON.parse(readFileSync(resolve(__dirname, '../fixtures/iran-provinces-src.geojson'), 'utf8'));
const RUNTIME = JSON.parse(readFileSync(resolve(__dirname, '../../src/data/iran-provinces.json'), 'utf8'));

const kinks = (kinksPkg as unknown as { default?: unknown }).default ?? kinksPkg;
const area = ((areaPkg as unknown as { default?: unknown }).default ?? areaPkg) as (f: unknown) => number;

const features: Array<{ properties: { id: string; fa: string; en: string }; geometry: { type: string; coordinates: unknown } }> = FIXTURE.features;

const FA_NAMES: Record<string, string> = {
  'IR-01': 'آذربایجان شرقی', 'IR-02': 'آذربایجان غربی', 'IR-03': 'اردبیل', 'IR-04': 'اصفهان',
  'IR-05': 'ایلام', 'IR-06': 'بوشهر', 'IR-07': 'تهران', 'IR-08': 'چهارمحال و بختیاری',
  'IR-10': 'خوزستان', 'IR-11': 'زنجان', 'IR-12': 'سمنان', 'IR-13': 'سیستان و بلوچستان',
  'IR-14': 'فارس', 'IR-15': 'کرمان', 'IR-16': 'کردستان', 'IR-17': 'کرمانشاه',
  'IR-18': 'کهگیلویه و بویراحمد', 'IR-19': 'گیلان', 'IR-20': 'لرستان', 'IR-21': 'مازندران',
  'IR-22': 'مرکزی', 'IR-23': 'هرمزگان', 'IR-24': 'همدان', 'IR-25': 'یزد',
  'IR-26': 'قم', 'IR-27': 'گلستان', 'IR-28': 'قزوین', 'IR-29': 'خراسان جنوبی',
  'IR-30': 'خراسان رضوی', 'IR-31': 'خراسان شمالی', 'IR-32': 'البرز',
};

function rings(geom: { type: string; coordinates: number[][] | number[][][] }): number[][] {
  if (geom.type === 'Polygon') return geom.coordinates as unknown as number[][];
  return (geom.coordinates as number[][][]).flat() as unknown as number[][];
}

function centroidLonLat(geom: { type: string; coordinates: unknown }): [number, number] {
  // مرکز هندسی بزرگ‌ترین حلقهٔ بیرونی (تقریبی برای کنترل جایگاه جغرافیایی)
  const polys: number[][][] = geom.type === 'Polygon'
    ? [(geom.coordinates as number[][][])[0]]
    : (geom.coordinates as number[][][][]).map((p) => p[0]);
  let best: number[][] = [];
  let bestArea = 0;
  for (const ring of polys) {
    let a = 0;
    for (let i = 0; i < ring.length - 1; i++) a += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    a = Math.abs(a / 2);
    if (a > bestArea) { bestArea = a; best = ring; }
  }
  const lon = best.reduce((s, c) => s + c[0], 0) / best.length;
  const lat = best.reduce((s, c) => s + c[1], 0) / best.length;
  return [lon, lat];
}

describe('هندسهٔ ۳۱ استان ایران (Natural Earth، ساده‌شدهٔ توپولوژی‌محور)', () => {
  test('دقیقاً ۳۱ استان با شناسهٔ یکتا و نام فارسی رسمی', () => {
    expect(features.length).toBe(31);
    const ids = features.map((f) => f.properties.id);
    expect(new Set(ids).size).toBe(31);
    for (const f of features) expect(f.properties.fa).toBe(FA_NAMES[f.properties.id]);
    expect(Object.keys(FA_NAMES).sort()).toEqual([...ids].sort());
  });

  test('هندسهٔ معتبر: حلقهٔ بسته، مساحت مثبت، بدون خود-تقاطع (kinks=0)', () => {
    for (const f of features) {
      for (const ring of rings(f.geometry)) {
        expect(ring.length).toBeGreaterThanOrEqual(4);
        expect(ring[0][0]).toBe(ring[ring.length - 1][0]);
        expect(ring[0][1]).toBe(ring[ring.length - 1][1]);
      }
      expect(area(f)).toBeGreaterThan(0);
      expect(kinks(f).features.length).toBe(0);
    }
  });

  test('جمع مساحت ≈ مساحت واقعی ایران (۱٬۶۴۸ هزار km² ± ۸٪)', () => {
    const total = features.reduce((s, f) => s + area(f), 0);
    const realArea = 1.648e12; // متر مربع — مساحت مستند ایران
    expect(total).toBeGreaterThan(realArea * 0.92);
    expect(total).toBeLessThan(realArea * 1.08);
  });

  test('جایگاه جغرافیایی استان‌های نمونه درست است (نه جابه‌جا، نه آینه‌ای)', () => {
    const byId = new Map(features.map((f) => [f.properties.id, f]));
    const [tehranLon, tehranLat] = centroidLonLat(byId.get('IR-07')!.geometry);
    expect(Math.abs(tehranLon - 51.3)).toBeLessThan(1.2);   // تهران ~51.3E
    expect(Math.abs(tehranLat - 35.4)).toBeLessThan(0.9);   // تهران ~35.4N
    const [hormLon, hormLat] = centroidLonLat(byId.get('IR-23')!.geometry);
    expect(hormLat).toBeLessThan(28.5);                     // هرمزگان جنوب
    expect(hormLon).toBeGreaterThan(54.5);                  // و شرق تنگهٔ هرمز
    const [sistLon] = centroidLonLat(byId.get('IR-13')!.geometry);
    expect(sistLon).toBeGreaterThan(59.5);                  // سیستان و بلوچستان شرقی‌ترین
    const [wazLon] = centroidLonLat(byId.get('IR-02')!.geometry);
    expect(wazLon).toBeLessThan(46.0);                      // آذربایجان غربی غربی‌ترین
    const [albLon, albLat] = centroidLonLat(byId.get('IR-32')!.geometry);
    expect(Math.abs(albLon - 51.0)).toBeLessThan(1.0);      // البرز شمال‌غرب تهران
    expect(albLat).toBeGreaterThan(35.5);
  });

  test('مرزهای مشترک واقعی بین همسایه‌ها حفظ شده (نقاط مشترک دقیق ≥ ۵)', () => {
    const byId = new Map(features.map((f) => [f.properties.id, f]));
    const shared = (a: string, b: string) => {
      const ptsA = new Set(rings(byId.get(a)!.geometry).flat().map((p) => p.join(',')));
      let n = 0;
      for (const ring of rings(byId.get(b)!.geometry)) for (const p of ring) if (ptsA.has(p.join(','))) n += 1;
      return n;
    };
    // همسایگی‌های مستند جغرافیایی — نمونهٔ معتبر از هر ناحیهٔ کشور
    const neighbours: Array<[string, string]> = [
      ['IR-07', 'IR-32'], // تهران-البرز
      ['IR-07', 'IR-21'], // تهران-مازندران
      ['IR-07', 'IR-12'], // تهران-سمنان
      ['IR-07', 'IR-22'], // تهران-مرکزی
      ['IR-07', 'IR-26'], // تهران-قم
      ['IR-04', 'IR-22'], // اصفهان-مرکزی
      ['IR-04', 'IR-26'], // اصفهان-قم
      ['IR-04', 'IR-14'], // اصفهان-فارس
      ['IR-04', 'IR-25'], // اصفهان-یزد
      ['IR-14', 'IR-23'], // فارس-هرمزگان
      ['IR-10', 'IR-20'], // خوزستان-لرستان
      ['IR-10', 'IR-05'], // خوزستان-ایلام
      ['IR-13', 'IR-23'], // سیستان-هرمزگان
      ['IR-15', 'IR-25'], // کرمان-یزد
      ['IR-30', 'IR-29'], // خراسان رضوی-جنوبی
      ['IR-19', 'IR-03'], // گیلان-اردبیل
      ['IR-21', 'IR-27'], // مازندران-گلستان
      ['IR-16', 'IR-17'], // کردستان-کرمانشاه
      ['IR-01', 'IR-02'], // آذ شرقی-آذ غربی
      ['IR-11', 'IR-28'], // زنجان-قزوین
    ];
    for (const [a, b] of neighbours) {
      expect(shared(a, b), `مرز مشترک ${a}-${b} باید حفظ شده باشد`).toBeGreaterThanOrEqual(5);
    }
  });

  test('استان‌های ساحلی/جزیره‌ای: هرمزگان و بوشهر MultiPolygon با جزایر واقعی‌اند', () => {
    const horm = features.find((f) => f.properties.id === 'IR-23')!;
    const bus = features.find((f) => f.properties.id === 'IR-06')!;
    expect(horm.geometry.type).toBe('MultiPolygon');
    expect((horm.geometry.coordinates as number[][][][]).length).toBeGreaterThan(2); // جزایر
    expect(bus.geometry.type).toBe('MultiPolygon');
  });

  test('projection ران‌تایم با viewBox سازگار است؛ نسبت ابعاد ≈ شکل واقعی ایران', () => {
    const proj = makeProjection(RUNTIME.projection);
    const [w, h] = RUNTIME.viewBox.split(' ').slice(2).map(Number);
    const [tx, ty] = proj.project([51.42, 35.67]);
    expect(tx).toBeGreaterThan(0); expect(tx).toBeLessThan(w);
    expect(ty).toBeGreaterThan(0); expect(ty).toBeLessThan(h);
    // Iran real aspect ≈ 1.08–1.25 (equirect φ0=32.5) — نه کشیده، نه فشرده
    expect(w / h).toBeGreaterThan(1.0);
    expect(w / h).toBeLessThan(1.25);
  });

  test('خروجی ران‌تایم: ۳۱ مسیر غیرخالی + مرز بیرونی + متادیتای منشأ', () => {
    expect(RUNTIME.provinces.length).toBe(31);
    for (const p of RUNTIME.provinces) {
      expect(p.d.startsWith('M')).toBe(true);
      expect(p.d).not.toContain('NaN');
      expect(FA_NAMES[p.id]).toBe(p.fa);
    }
    expect(RUNTIME.border.startsWith('M')).toBe(true);
    expect(RUNTIME.meta.license).toContain('Public Domain');
    expect(RUNTIME.meta.source).toContain('natural-earth-vector');
    expect(RUNTIME.meta.sourceBlobSha).toMatch(/^[0-9a-f]{40}$/);
  });
});
