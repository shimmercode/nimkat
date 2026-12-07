// Final Debug & UI Fidelity Audit — real-browser sweep of all routes × viewports.
// Evidence: overflow, h1, unnamed controls, unlabeled inputs, imgs (broken/no-alt),
// console/pageerror, http 4xx/5xx, duplicate identical GETs, external (3rd-party) hosts,
// font actually loaded, layout-shift-ish missing dims, and screenshots for UI comparison.
import {chromium, request as factory} from '@playwright/test';
const base=process.env.TEST_BASE_URL||'http://localhost:5173';
const exe=process.env.CHROMIUM_EXECUTABLE_PATH;
const SHOTS=process.env.AUDIT_SHOTS||'.cache/final-audit';
const browser=await chromium.launch({executablePath:exe});
const api=await factory.newContext({baseURL:base});
async function login(mobile,role){
  const o=await(await api.post('/api/auth/otp/request',{data:{mobile}})).json();
  if(!o.devCode)throw new Error('no devCode for '+mobile);
  await api.post('/api/auth/otp/verify',{data:{mobile,code:o.devCode,role}});
  return (await api.storageState()).cookies;
}
const admin=await login('09120000000','admin');
const studentPop=await login('09121111111','student');
const freshMobile='0937'+Date.now().toString().slice(-7);
const studentFresh=await login(freshMobile,'student');
const teacher=await login('09120000102','teacher'); // استاد با binding واقعی (seed)
const parent=await login('09120000003','parent');
const r=await api.get('/api/classes');const cls=(await r.json()).classes?.[0];
const rb=await api.get('/api/blog');const art=(await rb.json()).articles?.[0]||(await rb.json()).posts?.[0];
const ad=await api.get('/api/admin/pages');const pg=(await ad.json()).pages?.[0];
console.error('dyn ids:',cls?.id,art?.slug,pg?.slug);
const pages=[
 {p:'/',role:'guest'},{p:'/login',role:'guest'},{p:'/classes',role:'guest'},{p:`/classes/${cls?.id||1}`,role:'guest'},
 {p:'/club',role:'guest'},{p:'/contact',role:'guest'},{p:'/faq',role:'guest'},{p:'/blog',role:'guest'},
 {p:`/blog/${art?.slug||'x'}`,role:'guest'},{p:'/parent-guide',role:'guest'},
 {p:'/cancellation-policy',role:'guest'},{p:'/privacy',role:'guest'},{p:'/terms',role:'guest'},
 {p:'/sitemap',role:'guest'},{p:'/teachers/1',role:'guest'},{p:'/payment/result?code=test',role:'guest'},
 {p:'/panel',role:'studentPop'},{p:'/panel/calendar',role:'studentPop'},{p:'/panel/chat',role:'studentPop'},
 {p:'/panel/club',role:'studentPop'},{p:'/panel/earnings',role:'studentPop'},{p:'/panel/exams',role:'studentPop'},
 {p:'/panel/family',role:'studentPop'},{p:'/panel/files',role:'studentPop'},{p:'/panel/finance',role:'studentPop'},
 {p:'/panel/friendly',role:'studentPop'},{p:'/panel/notifications',role:'studentPop'},{p:'/panel/profile',role:'studentPop'},
 {p:'/panel/reports',role:'studentPop'},{p:'/panel/reviews',role:'studentPop'},{p:'/panel/shop',role:'studentPop'},
 {p:'/panel',role:'studentFresh'},{p:'/panel/finance',role:'studentFresh'},{p:'/panel/files',role:'studentFresh'},
 {p:'/panel/exams',role:'studentFresh'},{p:'/panel/shop',role:'studentFresh'},
 {p:'/teacher',role:'teacher'},{p:'/teacher/application',role:'teacher'},{p:'/teacher/calendar',role:'teacher'},
 {p:'/teacher/chat',role:'teacher'},{p:'/teacher/club',role:'teacher'},{p:'/teacher/earnings',role:'teacher'},
 {p:'/teacher/files',role:'teacher'},{p:'/teacher/finance',role:'teacher'},
 {p:'/parent',role:'parent'},{p:'/parent/files',role:'parent'},
 {p:'/admin/analytics',role:'admin'},{p:'/admin/blog',role:'admin'},{p:'/admin/chat',role:'admin'},
 {p:'/admin/club',role:'admin'},{p:'/admin/earnings',role:'admin'},{p:'/admin/finance',role:'admin'},
 {p:'/admin/integrations',role:'admin'},{p:'/admin/reviews',role:'admin'},{p:'/admin/shop',role:'admin'},
 {p:'/admin/support',role:'admin'},{p:'/admin/teaching',role:'admin'},
 {p:'/editor',role:'admin'},{p:pg?`/editor/${pg.slug}`:'/editor/pages-x',role:'admin'},
];
const cookiesFor={admin,studentPop,studentFresh,teacher,parent,guest:null};
const out=[];
const vws=[1440,768,390];
const snap=()=>({docW:document.documentElement.scrollWidth,vw:innerWidth,dir:document.documentElement.dir,lang:document.documentElement.lang,
 h1:document.querySelectorAll('h1').length,h1t:document.querySelector('h1')?.textContent.trim().slice(0,60)||'',
 main:!!document.querySelector('main'),text:document.body.innerText.length,
 unnamed:[...document.querySelectorAll('button,a[href]')].filter(el=>!el.getAttribute('aria-hidden')&&!el.textContent.trim()&&!el.getAttribute('aria-label')).length,
 imgsNoAlt:[...document.querySelectorAll('img')].filter(i=>i.getAttribute('alt')==null).length,
 imgsBroken:[...document.querySelectorAll('img')].filter(i=>i.complete&&i.naturalWidth===0&&!i.getAttribute('srcset')).map(i=>(i.getAttribute('src')||'').slice(0,60)),
 imgsNoDims:[...document.querySelectorAll('img:not([width]):not([height])')].filter(i=>!i.closest('picture')).filter(i=>{const s=getComputedStyle(i);return !(parseFloat(s.width)&&parseFloat(s.height));}).length,
 inputsNoLabel:[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(el=>!(el.closest('label')||el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')||el.id&&document.querySelector(`label[for="${el.id}"]`))).map(el=>el.type||el.tagName).slice(0,5),
 fontLoaded:[...document.fonts].filter(f=>f.family.includes('Yekan')).map(f=>f.family+'-'+f.weight+'-'+f.status).slice(0,3),
 lazyOff:[...document.querySelectorAll('img[loading="lazy"]')].length,imgs:document.querySelectorAll('img').length});
let ctxId=0;
for(const {p,role} of pages){
 const ctx=await browser.newContext({viewport:{width:1440,height:900}});
 if(cookiesFor[role])await ctx.addCookies(cookiesFor[role]);
 const page=await ctx.newPage();
 const errors=[],bad=[],external=new Set();
 let reqs=[],apiDups=null;
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120))});
 page.on('pageerror',e=>errors.push('pageerror: '+String(e).slice(0,120)));
 page.on('response',rs=>{
   if(rs.status()>=400&&!/favicon|_next\/static/.test(rs.url()))bad.push(rs.status()+' '+rs.url().replace(base,'').slice(0,80));
   const u=new URL(rs.url());
   if(!/^(localhost|127\.0\.0\.1)$/.test(u.hostname)&&!u.hostname.endsWith('.e2b.app'))external.add(u.hostname);
   reqs.push(u.pathname+u.search);
 });
 const countApiDups=()=>{
  const counts=new Map();
  for(const u of reqs){const key=u.split('?')[0];if(key.startsWith('/api/'))counts.set(key,(counts.get(key)||0)+1);}
  return [...counts.entries()].filter(([,n])=>n>1).map(([u,n])=>`${u}×${n}`).slice(0,5);
 };
 const results={p,role,views:{},errors:[],bad:[],external:[],apiDups:[],reqCount:0};
 // first pass @1440: collect network evidence
 await page.setViewportSize({width:1440,height:900});
 try{
   await page.goto(base+p,{waitUntil:'load',timeout:25000});
   await page.waitForLoadState('networkidle',{timeout:8000}).catch(()=>{});
   await page.waitForTimeout(250);
   results.apiDups=countApiDups();
   results.reqCount=reqs.length;
   const m=await page.evaluate(snap);
   results.views[1440]=m;
   await page.screenshot({path:`${SHOTS}/${role}${p.replace(/\//g,'_').replace(/[?=&]/g,'-')}-1440.png`,fullPage:false}).catch(()=>{});
 }catch(e){results.views[1440]={err:'goto: '+String(e).slice(0,60)};}
 reqs=[];
 // other viewports
 for(const w of [768,390]){
  await page.setViewportSize({width:w,height:900});
  try{await page.goto(base+p,{waitUntil:'load',timeout:20000});await page.waitForTimeout(200);
   const m=await page.evaluate(snap);
   results.views[w]=m;
   await page.screenshot({path:`${SHOTS}/${role}${p.replace(/\//g,'_').replace(/[?=&]/g,'-')}-${w}.png`,fullPage:false}).catch(()=>{});
  }catch(e){results.views[w]={err:'goto: '+String(e).slice(0,60)};}
 }
 results.errors=[...new Set(errors)].slice(0,4);results.bad=[...new Set(bad)].slice(0,6);
 out.push(results);
 await ctx.close();ctxId++;
}
await browser.close();
const fs=await import('node:fs');fs.writeFileSync('/tmp/final-audit.json',JSON.stringify(out,null,1));
// summary
let clean=0;
for(const r of out){
 const probs=[];
 for(const [w,v] of Object.entries(r.views)){
  if(v.err){probs.push(`@${w}:${v.err}`);continue;}
  if(v.docW>v.vw+2)probs.push(`@${w}: OVERFLOW ${v.docW}>${v.vw}`);
  if(v.h1!==1)probs.push(`@${w}: h1=${v.h1}`);
  if(v.unnamed&&v.unnamed.length)probs.push(`@${w}: unnamed=${v.unnamed.length}`);
  if(v.imgsBroken&&v.imgsBroken.length)probs.push(`@${w}: imgBroken=${v.imgsBroken.join(',')}`);
  if(v.fontLoaded&&!v.fontLoaded.some(x=>x.endsWith('loaded')))probs.push(`@${w}: font-not-loaded`);
 }
 if(r.errors.length)probs.push(`console: ${r.errors[0].slice(0,70)}`);
 if(r.bad.length)probs.push(`http: ${r.bad[0]}`);
 if(r.apiDups&&r.apiDups.length)probs.push(`apiDups: ${r.apiDups.join(',')}`);
 if(r.external.length)probs.push(`external: ${r.external.join(',')}`);
 if(probs.length)console.log(`${r.role} ${r.p} => ${probs.join(' | ')}`);
 else clean++;
}
console.log(`AUDITED ${out.length} route-visits; clean: ${clean}; shots: ${SHOTS}`);
