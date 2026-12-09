import { chromium } from '@playwright/test';
const BASE='http://localhost:5173';
const INIT=`(()=>{window.__shifts=[];new PerformanceObserver(l=>{for(const e of l.getEntries()){if(e.hadRecentInput)continue;window.__shifts.push({v:+e.value.toFixed(4),t:Math.round(e.startTime),srcs:(e.sources||[]).map(s=>{const n=s.node;let d='';if(n){d=n.nodeType===1?(n.tagName+'.'+String(n.className||'').slice(0,50)):('#'+n.nodeName);try{d+=' ['+(n.textContent||'').slice(0,40)+']'}catch(_){}}return{node:d,prev:JSON.stringify(s.previousRect),cur:JSON.stringify(s.currentRect)}})})}).observe({type:'layout-shift',buffered:true})})()`;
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
  const shifts=(await page.evaluate('window.__shifts'))||[];
  const total=shifts.reduce((s,x)=>s+x.v,0);
  console.log('\n###',path,'totalCLS=',total.toFixed(4),'events=',shifts.length);
  for(const s of shifts.slice(0,6)){console.log(' v='+s.v,'t='+s.t+'ms');for(const src of s.srcs.slice(0,3))console.log('   -',src.node,'prev',src.prev,'cur',src.cur)}
  await ctx.close();
}
await browser.close();
