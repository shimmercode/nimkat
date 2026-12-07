const {test}=require('node:test');
const assert=require('node:assert/strict');
const Database=require('better-sqlite3');
const express=require('express');
const {normalizePersian,resolveArea,distribution,teachersByArea,PROVINCES,CITIES}=require('../src/modules/geo/iran-geo.js');

/* مأموریت نقشهٔ دقیق — لایهٔ جغرافیا: نرمال‌سازی فارسی، نگاشت شناسه‌محور،
   شمارش یگانه، سطل‌های صادقانه (آنلاین/نامشخص)، صفحه‌بندی و عدم افشای دادهٔ خصوصی. */

async function fixture(t){
 const db=new Database(':memory:');db.exec(`CREATE TABLE teachers(id INTEGER PRIMARY KEY,name TEXT,subject TEXT,level TEXT,rating REAL,reviews_count INTEGER,areas TEXT);INSERT INTO teachers(areas) VALUES('مناطق ۱، ۲، ۳ و ۶ تهران'),('آنلاین'),('کرج'),('استان اصفهان'),('ييلام غيرمعتبر'),('بندر عباس'),('مناطق ۱ تا ۶ تهران'),(''),('تهران و کرج'),('آنلاین');`);
 const app=express();app.use(express.json());
 const iranGeo=require('../src/modules/geo/iran-geo.js');
 app.get('/api/teachers/distribution',(req,res)=>res.json(iranGeo.distribution(db)));
 app.get('/api/teachers/by-area',(req,res)=>{const r=iranGeo.teachersByArea(db,{provinceId:String(req.query.provinceId||''),city:req.query.city?String(req.query.city):'',limit:req.query.limit?Number(req.query.limit):12,offset:req.query.offset?Number(req.query.offset):0});if(r.error)return res.status(r.status||400).json({error:r.error});res.json(r);});
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));t.after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));db.close();});
 const request=async(path)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}/api${path}`);return {status:r.status,data:await r.json()};};
 return {db,request};
}

test('normalizePersian: ی/ک عربی، اعراب و نیم‌فاصله استاندارد می‌شوند؛ نگارش فاصله‌دار با alias پوشش داده می‌شود',()=>{
 assert.equal(normalizePersian('شهر كرد'),normalizePersian('شهر کرد')); // ك عربی → ک
 assert.equal(normalizePersian('مَشْهَد'),normalizePersian('مشهد'));     // اعراب
 assert.equal(normalizePersian('خرم\u200Cآباد'),normalizePersian('خرم آباد')); // نیم‌فاصله ≡ فاصله
 assert.equal(resolveArea('بندر عباس').city,'بندرعباس');   // نگارش فاصله‌دار → نام مبنا
 assert.equal(resolveArea('شهر کرد').city,'شهرکرد');       // نگارش دوبخشی → نام مبنا
});

test('resolveArea: تطبیق شناسه‌محور — هر استاد فقط یک استان؛ ناشناخته هرگز به تهران نمی‌رود',()=>{
 assert.deepEqual(resolveArea('مناطق ۱، ۲، ۳ و ۶ تهران'),{kind:'province',provinceId:'IR-07',provinceFa:'تهران',city:'تهران'});
 assert.deepEqual(resolveArea('آنلاین'),{kind:'online'});
 assert.deepEqual(resolveArea(''),{kind:'unmatched'});
 assert.equal(resolveArea('استان اصفهان').provinceId,'IR-04');
 assert.equal(resolveArea('کرج').provinceId,'IR-32');
 assert.equal(resolveArea('بندر عباس').city,'بندرعباس');
 // چند-محدوده‌ای: اولین تطبیق از راست، شمارش یگانه
 const multi=resolveArea('تهران و کرج');
 assert.equal(multi.kind,'province');assert.equal(multi.provinceId,'IR-07');
 // متن بی‌معنا → نامشخص (نه آنلاین، نه تهران)
 const bad=resolveArea('ييلام غيرمعتبر');
 assert.equal(bad.kind,'unmatched');
 // جدول کامل ۳۱ استان یکتا و سازگار با گازتیر
 assert.equal(PROVINCES.length,31);
 assert.equal(new Set(PROVINCES.map(p=>p.id)).size,31);
 for(const c of CITIES)assert.ok(PROVINCES.some(p=>p.id===c.provinceId),`شهر ${c.fa} باید استان معتبر داشته باشد`);
});

test('distribution: شمارش صحیح، سطل‌های آنلاین/نامشخص جدا، شهرها با مختصات مستند',async t=>{
 const f=await fixture(t);
 const d=await f.request('/teachers/distribution');
 assert.equal(d.status,200);
 const {data}=d;
 assert.equal(data.total,10);
 assert.equal(data.onlineOnly,2);
 assert.equal(data.unmatched,2); // '' و متن بی‌معنا
 assert.equal(data.provinces.length,4); // تهران، البرز، اصفهان، هرمزگان
 const tehran=data.provinces.find(p=>p.id==='IR-07');
 assert.equal(tehran.count,3); // دو مناطق تهران + «تهران و کرج» (اولین تطبیق)
 assert.equal(tehran.cities.find(c=>c.city==='تهران').count,3);
 const alborz=data.provinces.find(p=>p.id==='IR-32');
 assert.equal(alborz.count,1);
 assert.deepEqual(alborz.cities.find(c=>c.city==='کرج'),{city:'کرج',count:1,lat:35.8,lon:50.97});
 const hormoz=data.provinces.find(p=>p.id==='IR-23');
 assert.equal(hormoz.cities.find(c=>c.city==='بندرعباس').count,1);
 // سازگاری شمار شهر با استان و جمع کل
 const sum=data.provinces.reduce((s,p)=>s+p.count,0);
 assert.equal(sum,data.total-data.onlineOnly-data.unmatched);
 for(const p of data.provinces){const cs=p.cities.reduce((s,c)=>s+c.count,0);assert.ok(cs<=p.count);}
 // هیچ استادی دوبار شمرده نمی‌شود و هیچ نام/موبایلی در توزیع نیست
 assert.ok(!JSON.stringify(data).includes('سارا'));
 assert.ok(!JSON.stringify(data).match(/0912|@/));
});

test('by-area: صفحه‌بندی واقعی (limit/offset/hasMore) و فیلتر شهر',async t=>{
 const f=await fixture(t);
 const p1=await f.request('/teachers/by-area?provinceId=IR-07&limit=2&offset=0');
 assert.equal(p1.data.total,3);
 assert.equal(p1.data.items.length,2);
 assert.equal(p1.data.hasMore,true);
 const p2=await f.request('/teachers/by-area?provinceId=IR-07&limit=2&offset=2');
 assert.equal(p2.data.items.length,1);
 assert.equal(p2.data.hasMore,false);
 assert.equal(new Set([...p1.data.items,...p2.data.items].map(i=>i.id)).size,3); // بدون تکرار/حذف
 const city=await f.request(`/teachers/by-area?provinceId=IR-07&city=${encodeURIComponent('تهران')}`);
 assert.equal(city.data.total,3);
 assert.ok(city.data.items.every(i=>i.city==='تهران'));
});

test('by-area: ورودی نامعتبر 400 صریح و فقط فیلدهای عمومی (بدون موبایل/ایمیل/آدرس)',async t=>{
 const f=await fixture(t);
 assert.equal((await f.request('/teachers/by-area?provinceId=XX-99')).status,400);
 assert.equal((await f.request(`/teachers/by-area?provinceId=IR-07&city=${encodeURIComponent('شیراز')}`)).status,400);
 const ok=await f.request('/teachers/by-area?provinceId=IR-07');
 assert.equal(ok.status,200);
 for(const item of ok.data.items){
  assert.deepEqual(Object.keys(item).sort(),['city','id','level','name','rating','reviews_count','subject']);
  assert.ok(!JSON.stringify(item).match(/0912|@/));
 }
});

test('تغییر محدودهٔ استاد در DB بلافاصله در توزیع منعکس می‌شود (دادهٔ داینامیک، بدون کش کهنه)',async t=>{
 const f=await fixture(t);
 const before=(await f.request('/teachers/distribution')).data;
 assert.ok(!before.provinces.some(p=>p.id==='IR-15'));
 f.db.prepare("UPDATE teachers SET areas='بم' WHERE areas='آنلاین' AND rowid=(SELECT MIN(rowid) FROM teachers WHERE areas='آنلاین')").run();
 const after=(await f.request('/teachers/distribution')).data;
 const kerman=after.provinces.find(p=>p.id==='IR-15');
 assert.ok(kerman,'کرمان باید بعد از تغییر ظاهر شود');
 assert.equal(kerman.count,1);
 assert.equal(after.onlineOnly,before.onlineOnly-1);
 // و فهرست by-area همان استاد را با شهر بم برمی‌گرداند
 const list=(await f.request(`/teachers/by-area?provinceId=IR-15`)).data;
 assert.equal(list.total,1);
 assert.equal(list.items[0].city,'بم');
});
