#!/usr/bin/env node
/* مولد دادهٔ جغرافیایی نقشهٔ ایران — Natural Earth (Public Domain)
   ═══════════════════════════════════════════════════════════════
   منبع مرز استان‌ها:
     repo:  nvkelso/natural-earth-vector  (official Natural Earth vector mirror)
     file:  geojson/ne_10m_admin_1_states_provinces.geojson
     pin:   blob sha 4a8438f98ac7dfec7dc1739b1eaf91398ad33f22 (content-addressed = version pin)
     license: Public Domain (https://www.naturalearthdata.com/about/terms-of-use/)
   خروجی‌ها:
     1) frontend/src/data/iran-provinces.json        — TopoJSON ساده‌شده + pathهای bake‌شده برای ران‌تایم
     2) frontend/tests/fixtures/iran-provinces-src.geojson — هندسهٔ ساده‌شدهٔ (lonlat) برای تست‌های اعتبارسنجی
   اصلاحات مستندشده روی دادهٔ منبع:
     - کد iso_3166_2 در NE برای البرز به‌اشتباه «IR-07» (دوگان با تهران) است؛
       طبق اجماع NE + iso3166-2-db (npm) برای ۳۰ استان و اولین کد آزاد برای البرز: IR-31.
     - نگاشت نام انگلیسی NE → شناسهٔ ثابت نیمکت در جدول PROVINCE_TABLE انجام می‌شود.
   اجرا:  node scripts/build-iran-geo.mjs [--source /path/to/ne_10m_admin_1_states_provinces.geojson]
     اگر فایل منبع موجود نباشد، خودکار از GitHub API (blob pin) دانلود می‌شود.
   ───────────────────────────────────────────────────────────────── */
import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import topojsonServerPkg from 'topojson-server';
import topojsonSimplifyPkg from "topojson-simplify";
const { presimplify, simplify } = topojsonSimplifyPkg;
import topojsonClientPkg from 'topojson-client';
import kinksPkg from '@turf/kinks';
import areaPkg from '@turf/area';
const { topology: topojsonTopology } = topojsonServerPkg;
const topojsonClient = topojsonClientPkg;
const kinks = kinksPkg.default || kinksPkg;
const area = areaPkg.default || areaPkg;
import { makeProjection, PROJECTION_DEFAULTS } from '../src/utils/geo-projection.js';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE_REPO = 'nvkelso/natural-earth-vector';
const SOURCE_FILE = 'geojson/ne_10m_admin_1_states_provinces.geojson';
const SOURCE_BLOB_SHA = '4a8438f98ac7dfec7dc1739b1eaf91398ad33f22';
const PLACES_BLOB_SHA = '4da9c6b27b5cd41d7c930ea9cd0c1f84548b65fb'; // ne_10m_populated_places_simple.geojson (مرجع مختصات شهرها)

/* نام انگلیسی NE → شناسهٔ ثابت نیمکت + نام فارسی رسمی (فهرست ۳۱ استان) */
const PROVINCE_TABLE = [
  ['East Azarbaijan',            'IR-01', 'آذربایجان شرقی'],
  ['West Azarbaijan',            'IR-02', 'آذربایجان غربی'],
  ['Ardebil',                    'IR-03', 'اردبیل'],
  ['Esfahan',                    'IR-04', 'اصفهان'],
  ['Ilam',                       'IR-05', 'ایلام'],
  ['Bushehr',                    'IR-06', 'بوشهر'],
  ['Tehran',                     'IR-07', 'تهران'],
  ['Chahar Mahall and Bakhtiari','IR-08', 'چهارمحال و بختیاری'],
  ['Khuzestan',                  'IR-10', 'خوزستان'],
  ['Zanjan',                     'IR-11', 'زنجان'],
  ['Semnan',                     'IR-12', 'سمنان'],
  ['Sistan and Baluchestan',     'IR-13', 'سیستان و بلوچستان'],
  ['Fars',                       'IR-14', 'فارس'],
  ['Kerman',                     'IR-15', 'کرمان'],
  ['Kordestan',                  'IR-16', 'کردستان'],
  ['Kermanshah',                 'IR-17', 'کرمانشاه'],
  ['Kohgiluyeh and Buyer Ahmad', 'IR-18', 'کهگیلویه و بویراحمد'],
  ['Gilan',                      'IR-19', 'گیلان'],
  ['Lorestan',                   'IR-20', 'لرستان'],
  ['Mazandaran',                 'IR-21', 'مازندران'],
  ['Markazi',                    'IR-22', 'مرکزی'],
  ['Hormozgan',                  'IR-23', 'هرمزگان'],
  ['Hamadan',                    'IR-24', 'همدان'],
  ['Yazd',                       'IR-25', 'یزد'],
  ['Qom',                        'IR-26', 'قم'],
  ['Golestan',                   'IR-27', 'گلستان'],
  ['Qazvin',                     'IR-28', 'قزوین'],
  ['South Khorasan',             'IR-29', 'خراسان جنوبی'],
  ['Razavi Khorasan',            'IR-30', 'خراسان رضوی'],
  ['North Khorasan',             'IR-31', 'خراسان شمالی'],
  ['Alborz',                     'IR-32', 'البرز'],
];

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'user-agent': 'nimkat-geo-build', accept: 'application/vnd.github+json' } }, (res) => {
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

async function loadSource(cliPath) {
  if (cliPath && fs.existsSync(cliPath)) return JSON.parse(fs.readFileSync(cliPath, 'utf8'));
  const cache = '/tmp/geo/admin1.geojson';
  if (fs.existsSync(cache)) return JSON.parse(fs.readFileSync(cache, 'utf8'));
  console.log(`دریافت منبع از GitHub (blob pin ${SOURCE_BLOB_SHA.slice(0, 8)}…)`);
  const buf = await fetchUrl(`https://api.github.com/repos/${SOURCE_REPO}/git/blobs/${SOURCE_BLOB_SHA}`);
  const json = JSON.parse(buf.toString('utf8'));
  const decoded = Buffer.from(json.content, 'base64');
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, decoded);
  return JSON.parse(decoded.toString('utf8'));
}

function ringsOf(geom) {
  if (geom.type === 'Polygon') return geom.coordinates;
  return geom.coordinates.flat();
}

function bboxOf(geom) {
  let minX = 180, minY = 90, maxX = -180, maxY = -90;
  for (const ring of ringsOf(geom)) for (const [lon, lat] of ring) {
    if (lon < minX) minX = lon; if (lon > maxX) maxX = lon;
    if (lat < minY) minY = lat; if (lat > maxY) maxY = lat;
  }
  return [minX, minY, maxX, maxY];
}

async function main() {
  const cliPath = process.argv.includes('--source') ? process.argv[process.argv.indexOf('--source') + 1] : null;
  const raw = await loadSource(cliPath);

  // ── ۱) فیلتر ایران و نگاشت شناسهٔ ثابت ───────────────────────────────
  const nameToId = new Map(PROVINCE_TABLE.map(([en, id, fa]) => [en, { id, fa }]));
  const iranFeatures = raw.features.filter((f) => f.properties.admin === 'Iran');
  const provinces = [];
  const problems = [];
  for (const f of iranFeatures) {
    const en = f.properties.name;
    const mapped = nameToId.get(en);
    if (!mapped) { problems.push(`استان ناشناخته در منبع: ${en}`); continue; }
    provinces.push({ id: mapped.id, fa: mapped.fa, en, geometry: f.geometry });
  }
  if (provinces.length !== 31) problems.push(`تعداد استان‌ها ${provinces.length} است (باید ۳۱ باشد)`);
  const ids = new Set(provinces.map((p) => p.id));
  if (ids.size !== provinces.length) problems.push('شناسهٔ تکراری');
  for (const [en, id, fa] of PROVINCE_TABLE) if (!ids.has(id)) problems.push(`استان غایب: ${id} (${en})`);
  // کنترل صحت نام فارسی در برابر name_fa منبع (پیشوند «استان » حذف می‌شود)
  for (const f of iranFeatures) {
    const mapped = nameToId.get(f.properties.name);
    const neFa = String(f.properties.name_fa || '').replace(/^استان\s*/, '').trim();
    if (mapped && neFa && neFa !== mapped.fa) problems.push(`نام فارسی ناهمگون برای ${mapped.id}: NE="${neFa}" جدول="${mapped.fa}"`);
  }
  if (problems.length) { console.error('✗ خطای دادهٔ منبع:\n' + problems.join('\n')); process.exit(1); }
  console.log(`✓ ۳۱ استان از منبع برداشت شد (${iranFeatures.length} feature)`);

  // ── ۲) TopoJSON + ساده‌سازی توپولوژی‌محور (مرز مشترک = arc مشترک؛ بدون شکاف/هم‌پوشانی) ──
  const fc = { type: 'FeatureCollection', features: provinces.map((p) => ({ type: 'Feature', properties: { id: p.id, fa: p.fa, en: p.en }, geometry: p.geometry })) };
  const topology = topojsonTopology({ provinces: fc }, 1e5);
  presimplify(topology);
  const fullArea = area(topojsonClient.feature(topology, topology.objects.provinces));

  let chosen = null;
  for (const minArea of [2e-5, 5e-6, 1e-6]) {
    const t2 = JSON.parse(JSON.stringify(topology));
    presimplify(t2);
    simplify(t2, { minimumArea: minArea });
    const feats = topojsonClient.feature(t2, t2.objects.provinces).features;
    const kinkCount = feats.reduce((n, f) => n + kinks(f).features.length, 0);
    const areas = feats.map((f) => area(f));
    const minProvArea = Math.min(...areas);
    const outJson = JSON.stringify(t2);
    console.log(`  tolerance=${minArea} → ${(outJson.length / 1024).toFixed(0)}KB | kinks=${kinkCount} | کوچک‌ترین استان=${(minProvArea / 1e6).toFixed(0)}km² | مساحت کل=${(areas.reduce((a, b) => a + b, 0) / 1e9).toFixed(0)}هزار km²`);
    if (kinkCount === 0 && minProvArea > 3.5e9 && Math.abs(areas.reduce((a, b) => a + b, 0) - fullArea) / fullArea < 0.02) { chosen = { topology: t2, feats, minArea }; break; }
  }
  if (!chosen) { console.error('✗ هیچ سطح ساده‌سازی معتبری پیدا نشد'); process.exit(1); }
  const { topology: simp, feats } = chosen;

  // ── ۳) مرز بیرونی ایران (merge توپولوژی) ────────────────────────────
  const border = topojsonClient.merge(simp, simp.objects.provinces.geometries);

  // ── ۴) projection و bake کردن pathها ────────────────────────────────
  const bb = bboxOf(border);
  const proj = makeProjection();
  const [x0, y0] = proj.project([bb[0], bb[3]]);
  const [x1, y1] = proj.project([bb[2], bb[1]]);
  const pad = 14;
  const W = Math.ceil(x1 - x0 + pad * 2);
  const H = Math.ceil(y1 - y0 + pad * 2);
  const ox = pad - x0, oy = pad - y0;
  const finalProj = makeProjection({ k: proj.k, ox, oy });
  const pathOf = (geom) => {
    const rings = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    let d = '';
    for (const poly of rings) {
      for (const ring of poly) {
        const pts = ring.map((c) => finalProj.project(c));
        for (let i = 0; i < pts.length; i++) d += (i === 0 ? 'M' : 'L') + Math.round(pts[i][0] * 10) / 10 + ' ' + Math.round(pts[i][1] * 10) / 10;
        d += 'Z';
      }
    }
    return d;
  };

  const faById = new Map(provinces.map((p) => [p.id, p.fa]));
  const outProvinces = feats
    .map((f) => ({ id: f.properties.id, fa: f.properties.fa, en: f.properties.en, d: pathOf(f.geometry) }))
    .sort((a, b) => a.id.localeCompare(b.id));

  const dataJson = {
    viewBox: `0 0 ${W} ${H}`,
    projection: { phi0: PROJECTION_DEFAULTS.phi0, lon0: PROJECTION_DEFAULTS.lon0, latMax: PROJECTION_DEFAULTS.latMax, k: proj.k, ox, oy },
    provinces: outProvinces,
    border: pathOf(border),
    meta: {
      source: `github.com/${SOURCE_REPO} · ${SOURCE_FILE}`,
      sourceBlobSha: SOURCE_BLOB_SHA,
      placesBlobSha: PLACES_BLOB_SHA,
      license: 'Public Domain (Natural Earth Terms of Use)',
      simplification: `topojson presimplify+simplify minimumArea=${chosen.minArea} (توپولوژی‌محور؛ مرزهای مشترک حفظ می‌شوند)`,
      corrections: ['NE iso_3166_2 برای البرز «IR-07» بود (دوگان با تهران) → IR-32 طبق جدول مستند PROVINCE_TABLE'],
      ids: 'شناسهٔ ثابت نیمکت (ساختار ISO 3166-2:IR؛ اجماع NE + iso3166-2-db برای ۳۰ استان، البرز=IR-32 اولین کد آزاد پس از اجماع)',
    },
  };

  const fixture = { type: 'FeatureCollection', features: feats.map((f) => ({ type: 'Feature', properties: { id: f.properties.id, fa: f.properties.fa, en: f.properties.en }, geometry: f.geometry })) };

  fs.mkdirSync(path.join(ROOT, 'src/data'), { recursive: true });
  fs.mkdirSync(path.join(ROOT, 'tests/fixtures'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'src/data/iran-provinces.json'), JSON.stringify(dataJson));
  fs.writeFileSync(path.join(ROOT, 'tests/fixtures/iran-provinces-src.geojson'), JSON.stringify(fixture));
  const kb = (n) => (n / 1024).toFixed(0) + 'KB';
  console.log(`✓ src/data/iran-provinces.json → ${kb(fs.statSync(path.join(ROOT, 'src/data/iran-provinces.json')).size)} | viewBox ${dataJson.viewBox}`);
  console.log(`✓ tests/fixtures/iran-provinces-src.geojson → ${kb(fs.statSync(path.join(ROOT, 'tests/fixtures/iran-provinces-src.geojson')).size)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
