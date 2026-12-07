/* لایهٔ جغرافیای ایران — منبع واحد شناسهٔ استان، گازتیر شهر→استان و نرمال‌سازی فارسی.
   ═════════════════════════════════════════════════════════════════════════
   منابع داده (تاریخچهٔ ثبت‌شده):
   • مرز ۳۱ استان و مختصات شهرها: Natural Earth «ne_10m_admin_1_states_provinces» و
     «ne_10m_populated_places_simple» — repo: github.com/nvkelso/natural-earth-vector
     (blob pins در frontend/scripts/build-iran-geo.mjs) — مجوز: Public Domain.
   • شناسهٔ ثابت استان‌ها (ساختار ISO 3166-2:IR): اجماع دو منبع مستقل
     NE + iso3166-2-db (npm) برای ۳۰ استان؛ البرز (ایجاد ۱۳۸۹) = IR-32 اولین کد آزاد —
     منابع ISO منتشرشده با هم ناهماهنگ‌اند؛ این جدول مرجع رسمی نیمکت است و یکتایی‌اش با تست کنترل می‌شود.
   • مختصات شهرها = موقعیت عمومی شهر (هرگز موقعیت فردی استاد).
   قواعد شمارش:
   • هر استاد حداکثر یک بار و فقط در یک استان شمرده می‌شود (اولین تطبیق از راست متن).
   • «آنلاین» بدون محدودهٔ جغرافیایی = سطل جدا؛ متن ناشناخته/خالی = «نامشخص» —
     هرگز به تهران یا استان دیگری منتسب نمی‌شود.
   • استادِ در دایرکتوری عمومی (جدول teachers) طبق قواعد محصول قابل نمایش عمومی است؛
     اطلاعات خصوصی (موبایل/ایمیل/آدرس) در هیچ پاسخی از این ماژول نیست. */

const PROVINCES = [
  { id: 'IR-01', fa: 'آذربایجان شرقی', en: 'East Azarbaijan' },
  { id: 'IR-02', fa: 'آذربایجان غربی', en: 'West Azarbaijan' },
  { id: 'IR-03', fa: 'اردبیل', en: 'Ardebil' },
  { id: 'IR-04', fa: 'اصفهان', en: 'Esfahan' },
  { id: 'IR-05', fa: 'ایلام', en: 'Ilam' },
  { id: 'IR-06', fa: 'بوشهر', en: 'Bushehr' },
  { id: 'IR-07', fa: 'تهران', en: 'Tehran' },
  { id: 'IR-08', fa: 'چهارمحال و بختیاری', en: 'Chahar Mahall and Bakhtiari' },
  { id: 'IR-10', fa: 'خوزستان', en: 'Khuzestan' },
  { id: 'IR-11', fa: 'زنجان', en: 'Zanjan' },
  { id: 'IR-12', fa: 'سمنان', en: 'Semnan' },
  { id: 'IR-13', fa: 'سیستان و بلوچستان', en: 'Sistan and Baluchestan' },
  { id: 'IR-14', fa: 'فارس', en: 'Fars' },
  { id: 'IR-15', fa: 'کرمان', en: 'Kerman' },
  { id: 'IR-16', fa: 'کردستان', en: 'Kordestan' },
  { id: 'IR-17', fa: 'کرمانشاه', en: 'Kermanshah' },
  { id: 'IR-18', fa: 'کهگیلویه و بویراحمد', en: 'Kohgiluyeh and Buyer Ahmad' },
  { id: 'IR-19', fa: 'گیلان', en: 'Gilan' },
  { id: 'IR-20', fa: 'لرستان', en: 'Lorestan' },
  { id: 'IR-21', fa: 'مازندران', en: 'Mazandaran' },
  { id: 'IR-22', fa: 'مرکزی', en: 'Markazi' },
  { id: 'IR-23', fa: 'هرمزگان', en: 'Hormozgan' },
  { id: 'IR-24', fa: 'همدان', en: 'Hamadan' },
  { id: 'IR-25', fa: 'یزد', en: 'Yazd' },
  { id: 'IR-26', fa: 'قم', en: 'Qom' },
  { id: 'IR-27', fa: 'گلستان', en: 'Golestan' },
  { id: 'IR-28', fa: 'قزوین', en: 'Qazvin' },
  { id: 'IR-29', fa: 'خراسان جنوبی', en: 'South Khorasan' },
  { id: 'IR-30', fa: 'خراسان رضوی', en: 'Razavi Khorasan' },
  { id: 'IR-31', fa: 'خراسان شمالی', en: 'North Khorasan' },
  { id: 'IR-32', fa: 'البرز', en: 'Alborz' },
];

/* گازتیر شهرها — (نام فارسی مبنای نمایش، نام انگلیسی NE، شناسهٔ استان، lat, lon)
   مختصات عیناً از NE populated places؛ «کرج» در NE با استان قدیمی «Tehran» ثبت شده،
   اصلاح مستند: کرج → البرز (مرکز استان البرز از ۱۳۸۹). */
const CITIES = [
  ['تهران', 'Tehran', 'IR-07', 35.67, 51.42],
  ['مشهد', 'Mashhad', 'IR-30', 36.27, 59.57],
  ['اصفهان', 'Isfahan', 'IR-04', 32.70, 51.70],
  ['کرج', 'Karaj', 'IR-32', 35.80, 50.97],
  ['تبریز', 'Tabriz', 'IR-01', 38.09, 46.30],
  ['شیراز', 'Shiraz', 'IR-14', 29.63, 52.57],
  ['اهواز', 'Ahvaz', 'IR-10', 31.28, 48.72],
  ['قم', 'Qom', 'IR-26', 34.65, 50.95],
  ['کرمانشاه', 'Kermanshah', 'IR-17', 34.38, 47.06],
  ['زاهدان', 'Zahedan', 'IR-13', 29.50, 60.83],
  ['رشت', 'Rasht', 'IR-19', 37.30, 49.63],
  ['کرمان', 'Kerman', 'IR-15', 30.30, 57.08],
  ['ارومیه', 'Urmia', 'IR-02', 37.53, 45.00],
  ['همدان', 'Hamadan', 'IR-24', 34.80, 48.52],
  ['اراک', 'Arak', 'IR-22', 34.08, 49.70],
  ['یزد', 'Yazd', 'IR-25', 31.92, 54.37],
  ['قزوین', 'Qazvin', 'IR-28', 36.27, 50.00],
  ['بندرعباس', 'Bandar-e-Abbas', 'IR-23', 27.20, 56.27],
  ['خمینی‌شهر', 'Khomeini Shahr', 'IR-04', 32.70, 51.47],
  ['اردبیل', 'Ardabil', 'IR-03', 38.25, 48.30],
  ['خرم‌آباد', 'Khorramabad', 'IR-20', 33.48, 48.35],
  ['آبادان', 'Abadan', 'IR-10', 30.33, 48.28],
  ['زنجان', 'Zanjan', 'IR-11', 36.67, 48.50],
  ['سنندج', 'Sanandaj', 'IR-16', 35.30, 47.02],
  ['بیرجند', 'Birjand', 'IR-29', 32.88, 59.22],
  ['دزفول', 'Dezful', 'IR-10', 32.38, 48.47],
  ['گرگان', 'Gorgan', 'IR-27', 36.83, 54.48],
  ['ساری', 'Sari', 'IR-21', 36.55, 53.10],
  ['بروجرد', 'Borujerd', 'IR-20', 33.92, 48.80],
  ['کاشان', 'Kashan', 'IR-04', 33.98, 51.58],
  ['زابل', 'Zabol', 'IR-13', 31.02, 61.48],
  ['سبزوار', 'Sabzewar', 'IR-30', 36.22, 57.63],
  ['نیشابور', 'Neyshabur', 'IR-30', 36.22, 58.82],
  ['آمل', 'Amol', 'IR-21', 36.47, 52.36],
  ['بجنورد', 'Bojnurd', 'IR-31', 37.47, 57.32],
  ['خوی', 'Khvoy', 'IR-02', 38.53, 44.97],
  ['ورامین', 'Varamin', 'IR-07', 35.32, 51.65],
  ['ملایر', 'Malayer', 'IR-24', 34.32, 48.85],
  ['ساوه', 'Saveh', 'IR-22', 35.02, 50.33],
  ['سیرجان', 'Sirjan', 'IR-15', 29.47, 55.73],
  ['بوشهر', 'Bandar-e Bushehr', 'IR-06', 28.92, 50.83],
  ['مهاباد', 'Mahabad', 'IR-02', 36.77, 45.72],
  ['گنبد کاووس', 'Gonbad-e Kavus', 'IR-27', 37.25, 55.17],
  ['کاشمر', 'Kashmar', 'IR-30', 35.18, 58.45],
  ['مسجدسلیمان', 'Masjed Soleyman', 'IR-10', 31.98, 49.30],
  ['ایلام', 'Ilam', 'IR-05', 33.63, 46.43],
  ['مراغه', 'Maragheh', 'IR-01', 37.42, 46.22],
  ['قوچان', 'Quchan', 'IR-30', 37.11, 58.50],
  ['شهرود', 'Shahrud', 'IR-12', 36.42, 54.96],
  ['شهرکرد', 'Shahrekord', 'IR-08', 32.32, 50.85],
  ['مرودشت', 'Marv Dasht', 'IR-14', 29.80, 52.82],
  ['سمنان', 'Semnan', 'IR-12', 35.55, 53.37],
  ['فسا', 'Fasa', 'IR-14', 28.97, 53.67],
  ['قمصر', 'Qomsheh', 'IR-04', 32.01, 51.86],
  ['تربت جام', 'Torbat-e Jam', 'IR-30', 35.22, 60.61],
  ['اهر', 'Ahar', 'IR-01', 38.48, 47.06],
  ['بم', 'Bam', 'IR-15', 29.11, 58.36],
  ['یاسوج', 'Yasuj', 'IR-18', 30.66, 51.59],
  ['بهبهان', 'Behbehan', 'IR-10', 30.58, 50.26],
  ['چابهار', 'Chabahar', 'IR-13', 25.30, 60.63],
  ['بیجار', 'Bijar', 'IR-16', 35.87, 47.59],
  ['قصر شیرین', 'Qasr-e Shirin', 'IR-17', 34.51, 45.58],
].map(([fa, en, provinceId, lat, lon]) => ({ fa, en, provinceId, lat, lon }));

/* نام‌های جایگزین رایج → گازتیر (نام مبنا). تطبیق همیشه روی متنِ نرمال‌شده انجام می‌شود. */
const CITY_ALIASES = [
  ['بندر عباس', 'بندرعباس'], ['بندر بوشهر', 'بوشهر'], ['شهر کرد', 'شهرکرد'],
  ['گنبد', 'گنبد کاووس'], ['خمینی شهر', 'خمینی‌شهر'],
  ['مسجد سلیمان', 'مسجدسلیمان'], ['مشهد مقدس', 'مشهد'], ['شهر رود', 'شهرود'], ['خرماباد', 'خرم‌آباد'],
];

const PROVINCE_ALIASES = [
  ['آذربایجان شرقی', 'IR-01'], ['آذربایجان غربی', 'IR-02'], ['اردبیل', 'IR-03'],
  ['اصفهان', 'IR-04'], ['البرز', 'IR-32'], ['ایلام', 'IR-05'], ['بوشهر', 'IR-06'],
  ['تهران بزرگ', 'IR-07'], ['تهران', 'IR-07'], ['چهارمحال و بختیاری', 'IR-08'], ['چهارمحال', 'IR-08'],
  ['خراسان جنوبی', 'IR-29'], ['خراسان رضوی', 'IR-30'], ['خراسان شمالی', 'IR-31'],
  ['خوزستان', 'IR-10'], ['زنجان', 'IR-11'], ['سمنان', 'IR-12'],
  ['سیستان و بلوچستان', 'IR-13'], ['سیستان', 'IR-13'],
  ['فارس', 'IR-14'], ['قزوین', 'IR-28'], ['قم', 'IR-26'], ['کردستان', 'IR-16'],
  ['کرمان', 'IR-15'], ['کرمانشاه', 'IR-17'], ['کهگیلویه و بویراحمد', 'IR-18'],
  ['گلستان', 'IR-27'], ['گیلان', 'IR-19'], ['لرستان', 'IR-20'], ['مازندران', 'IR-21'],
  ['مرکزی', 'IR-22'], ['هرمزگان', 'IR-23'], ['همدان', 'IR-24'], ['یزد', 'IR-25'],
];

const ONLINE_TOKENS = ['آنلاین', 'انلاین', 'آن لاین', 'online'];

function normalizePersian(input) {
  let s = String(input ?? '').toLowerCase();
  s = s.replace(/[\u064A]/g, '\u06CC')          // ي عربی → ی
       .replace(/[\u0643]/g, '\u06A9')          // ك عربی → ک
       .replace(/[\u0629]/g, '\u0647')          // ة → ه
       .replace(/[\u0640]/g, '')                // کشیده
       .replace(/[\u064B-\u0652\u0670\u0653-\u0655]/g, '') // اعراب
       .replace(/[\u200C\u200D\u200E\u200F]/g, ' ') // نیم‌فاصله/علامت‌های کنترلی → فاصله
       .replace(/[\u0660-\u0669]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0x0660 + 0x06F0)) // ارقام عربی → فارسی
       .replace(/[.,،؛:؛!؟«»"'\-–—_/\\(){}[\]@#*+|~\u00A0]/g, ' ')
       .replace(/\s+/g, ' ')
       .trim();
  return s;
}

const cityIndex = (() => {
  const byFa = new Map();
  for (const c of CITIES) byFa.set(normalizePersian(c.fa), c);
  for (const c of CITIES) for (const a of CITY_ALIASES) {
    if (a[1] === c.fa && !byFa.has(normalizePersian(a[0]))) byFa.set(normalizePersian(a[0]), c);
  }
  return byFa;
})();

const provinceIndex = new Map(PROVINCE_ALIASES.map(([alias, id]) => [normalizePersian(alias), id]));
const provinceById = new Map(PROVINCES.map((p) => [p.id, p]));

/* یافتن تطبیق‌های مرزی (word-boundary) روی متن نرمال‌شده — طولانی‌ترین تطبیق در هر جایگاه */
function findMatches(text, index) {
  const hits = [];
  for (const [phrase, value] of index) {
    let from = 0;
    for (;;) {
      const at = text.indexOf(phrase, from);
      if (at < 0) break;
      const beforeOk = at === 0 || text[at - 1] === ' ';
      const afterAt = at + phrase.length;
      const afterOk = afterAt === text.length || text[afterAt] === ' ';
      if (beforeOk && afterOk) {
        const prev = hits.find((h) => h.at === at);
        if (!prev || phrase.length > prev.len) hits.push({ at, len: phrase.length, value, phrase });
      }
      from = at + 1;
    }
  }
  hits.sort((a, b) => (a.at - b.at) || (b.len - a.len));
  const filtered = [];
  for (const h of hits) if (!filtered.some((g) => h.at < g.at + g.len && g.at < h.at + h.len)) filtered.push(h);
  return filtered;
}

/* تشخیص محدودهٔ استاد از متن آزاد `areas` — خروجی قطعی و یگانه:
   {kind:'province', provinceId, city?} | {kind:'online'} | {kind:'unmatched'} */
function resolveArea(text) {
  const norm = normalizePersian(text);
  const tokens = new Set(norm.split(' ').filter(Boolean));
  const isOnline = ONLINE_TOKENS.some((t) => tokens.has(normalizePersian(t)));
  const pHits = findMatches(norm, provinceIndex);
  const cHits = findMatches(norm, cityIndex);
  const first = pHits.length && (!cHits.length || pHits[0].at <= cHits[0].at) ? pHits[0] : cHits[0];
  if (first) {
    const provinceId = first.value && typeof first.value === 'object' ? first.value.provinceId : first.value;
    const cityHits = cHits.filter((h) => (typeof h.value === 'object' ? h.value.provinceId : h.value) === provinceId);
    const city = cityHits.length ? cityHits[0].value.fa : (typeof first.value === 'object' ? first.value.fa : null);
    return { kind: 'province', provinceId, provinceFa: provinceById.get(provinceId).fa, city: city || null };
  }
  if (isOnline) return { kind: 'online' };
  return { kind: 'unmatched' };
}

/* توزیع جغرافیایی از DB — یک پرس‌وجو، بدون N+1، بدون دادهٔ نمایشی */
function distribution(db) {
  const rows = db.prepare('SELECT id, name, subject, level, rating, reviews_count, areas FROM teachers ORDER BY id ASC').all();
  const perProvince = new Map();
  let onlineOnly = 0;
  let unmatched = 0;
  for (const t of rows) {
    const res = resolveArea(t.areas);
    if (res.kind === 'province') {
      if (!perProvince.has(res.provinceId)) perProvince.set(res.provinceId, { count: 0, cities: new Map() });
      const bucket = perProvince.get(res.provinceId);
      bucket.count += 1;
      if (res.city) bucket.cities.set(res.city, (bucket.cities.get(res.city) || 0) + 1);
    } else if (res.kind === 'online') onlineOnly += 1;
    else unmatched += 1;
  }
  const provinces = PROVINCES
    .filter((p) => perProvince.has(p.id))
    .map((p) => {
      const bucket = perProvince.get(p.id);
      const cities = CITIES.filter((c) => c.provinceId === p.id && bucket.cities.has(c.fa))
        .map((c) => ({ city: c.fa, count: bucket.cities.get(c.fa), lat: c.lat, lon: c.lon }))
        .sort((a, b) => (b.count - a.count) || a.city.localeCompare(b.city, 'fa'));
      return { id: p.id, name: p.fa, count: bucket.count, cities };
    })
    .sort((a, b) => (b.count - a.count) || a.id.localeCompare(b.id));
  return { total: rows.length, onlineOnly, unmatched, provinces };
}

/* فهرست صفحه‌بندی‌شدهٔ استادان یک استان/شهر — فقط فیلدهای عمومی */
function teachersByArea(db, { provinceId, city, limit = 12, offset = 0 }) {
  const prov = provinceById.get(provinceId);
  if (!prov) return { error: 'شناسهٔ استان معتبر نیست.', status: 400 };
  let cityFa = null;
  if (city) {
    const norm = normalizePersian(city);
    const hit = CITIES.find((c) => c.provinceId === provinceId && normalizePersian(c.fa) === norm);
    if (!hit) return { error: 'شهر موردنظر در این استان یافت نشد.', status: 400 };
    cityFa = hit.fa;
  }
  const rows = db.prepare('SELECT id, name, subject, level, rating, reviews_count, areas FROM teachers ORDER BY id ASC').all();
  const items = [];
  for (const t of rows) {
    const res = resolveArea(t.areas);
    if (res.kind !== 'province' || res.provinceId !== provinceId) continue;
    if (cityFa && res.city !== cityFa) continue;
    items.push({ id: t.id, name: t.name, subject: t.subject, level: t.level, rating: t.rating, reviews_count: t.reviews_count, city: res.city || '' });
  }
  const lim = Math.min(Math.max(Number(limit) || 12, 1), 24);
  const off = Math.max(Number(offset) || 0, 0);
  return { provinceId, name: prov.fa, city: cityFa || '', total: items.length, items: items.slice(off, off + lim), hasMore: off + lim < items.length };
}

module.exports = { PROVINCES, CITIES, normalizePersian, resolveArea, distribution, teachersByArea, provinceById };
