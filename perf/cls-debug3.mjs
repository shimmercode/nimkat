import { chromium } from '@playwright/test';
const BASE='http://localhost:5173';
const INIT=`(() => {
  window.__perf = { lcp: null, cls: 0, longtasks: [], events: [], shifts: [] };
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.lcp = { startTime: e.startTime, size: e.size, element: e.element ? (e.element.tagName + '.' + String(e.element.className || '').slice(0, 60)) : null }; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { if(!e.hadRecentInput){ window.__perf.cls += e.value; window.__perf.shifts.push({v:+e.value.toFixed(4),t:Math.round(e.startTime),srcs:(e.sources||[]).map(s=>{try{const n=s.node;let d='node='+(n?(n.nodeType===1?(n.tagName+'.'+String(n.className||'').slice(0,50)+' ['+(n.textContent||'').slice(0,40)+']'):'/'+n.nodeName):'NULL');return d+' keys='+Object.keys(s).join('|')+' prev='+JSON.stringify(s.previousRect&&{x:s.previousRect.x,y:s.previousRect.y,w:s.previousRect.width,h:s.previousRect.height})+' cur='+JSON.stringify(s.currentRect&&{x:s.currentRect.x,y:s.currentRect.y,w:s.currentRect.width,h:s.currentRect.height})}catch(err){return 'ERR '+err}})})} } }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.longtasks.push({ t: e.startTime, d: e.duration }); }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) { if (e.duration >= 16) window.__perf.events.push({ t: e.startTime, d: e.duration, name: e.name, interaction: e.interactionId || null }); } }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch (_) {}
  try { localStorage.setItem('nk_first_reg_promo_dismissed_v1', '1'); } catch (_) {}
})();`;
const browser=await chromium.launch({executablePath:'/tmp/chromium-wrapper',args:['--no-sandbox','--disable-dev-shm-usage']});
for(const path of ['/panel/club','/panel/chat','/panel']){
  const ctx=await browser.newContext({viewport:{width:768,height:1024}});
  await ctx.addInitScript(`try{localStorage.setItem('nk_first_reg_promo_dismissed_v1','1')}catch(_){};` + INIT);
  // login student
  const r1=await fetch(BASE+'/api/auth/otp/request',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mobile:'09120000001'})});
  const {devCode}=await r1.json();
  const r2=await fetch(BASE+'/api/auth/otp/verify',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mobile:'09120000001',code:devCode})});
  const jar={};for(const[k,v]of r2.headers){if(k==='set-cookie'){const m=v.match(/^([^=]+)=([^;]*)/);if(m)jar[m[1]]=m[2]}}
  await ctx.addCookies(Object.entries(jar).map(([name,value])=>({name,value,domain:'localhost',path:'/'})));
  const page=await ctx.newPage();
  await page.goto(BASE+path,{waitUntil:'load',timeout:30000});
  await page.waitForTimeout(2500);
  const perf=await page.evaluate('window.__perf');const shifts=(perf&&perf.shifts)||[];
  const total=(perf&&perf.cls)||0;
  console.log('\n###',path,'totalCLS=',total.toFixed(4),'events=',shifts.length);
  for(const s of shifts.slice(0,6)){console.log(' v='+s.v,'t='+s.t+'ms');for(const src of s.srcs.slice(0,3))console.log('   -',src)}
  await ctx.close();
}
await browser.close();
