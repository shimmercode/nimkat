import { overflowCulprits } from '../helpers/layout';
import {test,expect} from '@playwright/test';

test('late anonymous bootstrap cannot undo a completed OTP login',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  let release!:()=>void;const hold=new Promise<void>(r=>release=r);let intercepted=false;
  await page.route('**/api/auth/me',async route=>{if(!intercepted){intercepted=true;await hold;await route.fulfill({json:{user:null}});}else await route.continue();});
  await page.goto('/login');
  const mobile=`0936${Date.now().toString().slice(-7)}`;
  await page.getByLabel('شماره موبایل',{exact:true}).fill(mobile);
  const response=page.waitForResponse(r=>r.url().includes('/auth/otp/request'));
  await page.getByRole('button',{name:'ارسال کد تأیید'}).click();
  const otp=await(await response).json();
  const boxes=page.locator('.otp-boxes input');await expect(boxes).toHaveCount(5);
  const code=otp.devCode;expect(code).toBeTruthy();
  for(let i=0;i<5;i++)await boxes.nth(i).fill(code![i]);
  await page.getByRole('button',{name:'تأیید و ورود'}).click();
  await expect(page).toHaveURL(/\/panel$/);release();
  await expect(page.getByRole('button',{name:'باز کردن پشتیبانی نیمکت'})).toBeVisible();
  await page.reload();await expect(page).toHaveURL(/\/panel$/);
  const me=await page.evaluate(async()=>await(await fetch('/api/auth/me')).json());expect(me.user?.mobile).toBe(mobile);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), await overflowCulprits(page)).toBeTruthy();
});
for(const width of [320,375,768,1024,1440])test(`hero fields work and inherit Yekan at ${width}`,async({page})=>{
  await page.setViewportSize({width,height:900});await page.goto('/');
  const search=page.getByRole('form',{name:'جستجوی کلاس'}).first();await expect(search).toBeVisible();
  await search.getByRole('combobox',{name:'نوع کلاس',exact:true}).selectOption('گروهی');
  await search.getByRole('combobox',{name:'مقطع',exact:true}).selectOption('متوسطه دوم');
  await search.getByRole('combobox',{name:'درس',exact:true}).selectOption('ریاضی');
  await search.getByRole('button',{name:'حضوری',exact:true}).click();
  expect(await search.getByRole('combobox',{name:'درس',exact:true}).evaluate(el=>getComputedStyle(el).fontFamily)).toContain('YekanBakh');
  const bounds=await search.boundingBox();expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(width+1);
  await search.getByRole('button',{name:'جستجو',exact:true}).click();await expect(page).toHaveURL(/\/classes\?/);
  expect(new URL(page.url()).searchParams.get('subject')).toBe('ریاضی');
  await expect(page.getByRole('combobox',{name:'درس',exact:true})).toHaveValue('ریاضی');
  await expect(page.getByRole('button',{name:'حضوری',exact:true}).first()).toHaveClass(/is-active/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), await overflowCulprits(page)).toBeTruthy();
});

test('OTP session survives reload inside a cross-site preview iframe',async({page})=>{
 // Diagnostic evidence (names/status only, no cookie values or secrets). Surfaced in the failure message.
 const ev:Record<string,any>={stage:'start',dns:{},probes:{},responses:[],failed:[],console:[],frameEvents:[]};
 const dns=await import('node:dns/promises');
 for(const h of ['localhost','127.0.0.1']){try{ev.dns[h]=(await dns.lookup(h,{all:true})).map(a=>a.family+':'+a.address);}catch(e:any){ev.dns[h]='ERR '+e.code;}}
 for(const u of ['http://localhost:5173/login','http://127.0.0.1:5173/login','http://[::1]:5173/login']){
  try{const r=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(4000)});ev.probes[u]={status:r.status,xfo:r.headers.get('x-frame-options'),csp:(r.headers.get('content-security-policy')||'').slice(0,80),setCookie:r.headers.getSetCookie().map(c=>c.split('=')[0])};}
  catch(e:any){ev.probes[u]='ERR '+(e.cause?.code||e.code||e.message).toString().slice(0,60);}
 }
 page.on('response',r=>{if(r.url().includes(':5173')&&ev.responses.length<25){const h=r.headers();ev.responses.push([r.url().replace(/^https?:\/\/[^/]+/,''),r.status(),h['location']||'',h['x-frame-options']||'',(h['set-cookie']||'').split('=')[0]]);}});
 page.on('requestfailed',r=>{if(ev.failed.length<10)ev.failed.push([r.url().replace(/^https?:\/\/[^/]+/,''),(r.failure()?.errorText||'').slice(0,40)]);});
 page.on('console',m=>{if(m.type()==='error'&&ev.console.length<8)ev.console.push(m.text().slice(0,120));});
 page.on('framenavigated',f=>{if(ev.frameEvents.length<12)ev.frameEvents.push(f.url().replace(/^https?:\/\/[^/]+/,'').slice(0,60));});
 const embedServer=(await import('node:http')).createServer((_req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<iframe title="Preview" src="http://localhost:5173/login" style="width:100%;height:900px;border:0"></iframe>');});
 await new Promise<void>(r=>embedServer.listen(0,'127.0.0.1',()=>r()));
 const embedPort=(embedServer.address() as any).port;
 try{
 ev.stage='embed-goto';
 await page.goto(`http://127.0.0.1:${embedPort}/embedded-login-test`);
 const frame=page.frameLocator('iframe');const mobile=`0937${Date.now().toString().slice(-7)}`;
 ev.stage='frame-label';
 await frame.getByLabel('شماره موبایل',{exact:true}).fill(mobile,{timeout:20000});
 const response=page.waitForResponse(r=>r.url().includes('/auth/otp/request'));
 ev.stage='otp-request';
 await frame.getByRole('button',{name:'ارسال کد تأیید'}).click();const otp=await(await response).json();expect(otp.devCode).toBeTruthy();
 for(let i=0;i<5;i++)await frame.locator('.otp-boxes input').nth(i).fill(otp.devCode[i]);
 ev.stage='otp-verify';
 await frame.getByRole('button',{name:'تأیید و ورود'}).click();
 ev.stage='panel';
 await expect(frame.locator('.panel-page')).toBeVisible();
 const child=page.frames().find(f=>f.url().includes('localhost:5173/panel'))!;
 ev.stage='reload';
 await Promise.all([child.waitForNavigation({waitUntil:'load'}),child.evaluate(()=>window.location.reload())]);await expect(frame.locator('.panel-page')).toBeVisible();
 ev.stage='me';
 const me=await child.evaluate(async()=>await(await fetch('/api/auth/me')).json());expect(me.user.mobile).toBe(mobile);
 ev.stage='passed';
 }catch(e:any){
  ev.frames=page.frames().map(f=>f.url().replace(/^https?:\/\/[^/]+/,'').slice(0,50));
  const local=page.frames().find(f=>f.url().includes('localhost:5173'));
  ev.localFrame=local?{labels:await local.locator('label').count().catch(()=>-1),inputs:await local.locator('input').count().catch(()=>-1),bodyLen:(await local.content().catch(()=>'')).length}:'none';
  const ps=(v:any)=>typeof v==='string'?v:v?.status??'?';
  const fam=(a:any)=>Array.isArray(a)?a.map((x:string)=>x.split(':')[0]).join(','):String(a);
  const docs=ev.responses.slice(0,4).map((r:any)=>r[1]+(r[2]?'L':'')).join('/');
  const sc=ev.responses.reduce((n:number,r:any)=>n+(r[4]?1:0),0);
  const ckAll=await page.context().cookies('http://localhost:5173').catch(()=>[] as any[]);
  const alertText=await page.frames().find(f=>f.url().includes('localhost:5173'))?.locator('[role="alert"]').first().textContent({timeout:1000}).catch(()=>null);
  const parts=[`ck=${ckAll.length}`,`sx=${ckAll.some((c:any)=>/sess|auth|tok/i.test(c.name))?1:0}`,`al=${String(alertText||'').replace(/\s+/g,' ').slice(0,36)}`,`st=${ev.stage}`,`dl=${fam(ev.dns.localhost)}`,`d1=${fam(ev.dns['127.0.0.1'])}`,`pL=${ps(ev.probes['http://localhost:5173/login'])}`,`p1=${ps(ev.probes['http://127.0.0.1:5173/login'])}`,`p6=${ps(ev.probes['http://[::1]:5173/login'])}`,`rs=${docs||'none'}`,`sc=${sc}`,`rf=${ev.failed.length}`,`fe=${String(ev.failed[0]?.[1]||'none').replace(/^net::/,'').slice(0,30)}`,`fu=${String(ev.failed[0]?.[0]||'').slice(0,14)}`,`cn=${ev.console.length}`,`fr=${(ev.frames||[]).join('|')}`,`lb=${ev.localFrame?.labels??ev.localFrame}`];
  throw new Error('IFRAME_EV '+parts.join(' ').slice(0,250));
 }finally{embedServer.close();}
});

test('blocked cookies give a clear error instead of an endless panel/login bounce',async({page})=>{
 await page.route('**/api/auth/otp/verify',r=>r.fulfill({json:{ok:true,user:{id:987654,name:'Test',role:'student'}}}));
 await page.goto('/login');await page.getByLabel('شماره موبایل',{exact:true}).fill(`0939${Date.now().toString().slice(-7)}`);await page.getByRole('button',{name:'ارسال کد تأیید'}).click();await expect(page.locator('.otp-boxes input')).toHaveCount(5);
 for(let i=0;i<5;i++)await page.locator('.otp-boxes input').nth(i).fill('1');await page.getByRole('button',{name:'تأیید و ورود'}).click();await expect(page.locator('body')).toContainText('کوکی ورود را ذخیره نکرد');await expect(page).toHaveURL(/\/login$/);
});

test('SMS autofill accepts the full Arabic code and international phone number, then persists a real panel session',async({page})=>{
 await page.goto('/login');const mobile=`0934${Date.now().toString().slice(-7)}`;await page.getByLabel('شماره موبایل',{exact:true}).fill('+98'+mobile.slice(1));await expect(page.getByLabel('شماره موبایل',{exact:true})).toHaveValue(mobile);const response=page.waitForResponse(r=>r.url().includes('/auth/otp/request'));await page.getByRole('button',{name:'ارسال کد تأیید'}).click();const {devCode}=await(await response).json();expect(devCode).toBeTruthy();await page.locator('.otp-boxes input').first().fill(devCode.replace(/\d/g,(d:string)=>'٠١٢٣٤٥٦٧٨٩'[Number(d)]));await expect(page.getByRole('button',{name:'تأیید و ورود'})).toBeEnabled();await page.getByRole('button',{name:'تأیید و ورود'}).click();await expect(page).toHaveURL(/\/panel$/);await expect(page.getByRole('heading',{name:'داشبورد شاگرد',exact:true})).toBeVisible();await page.reload();await expect(page.getByRole('heading',{name:'داشبورد شاگرد',exact:true})).toBeVisible();await page.goto('/panel/calendar');await expect(page.getByRole('heading',{name:'تقویم و کلاس‌های من'})).toBeVisible();await page.goto('/panel/finance');await expect(page.getByRole('heading',{name:'امور مالی و رزروها'})).toBeVisible();
});
test('delayed refresh cookie clearing finishes before OTP creates the new session',async({page})=>{
 let release!:()=>void;const hold=new Promise<void>(r=>release=r);let started=false,me=0,verified=0;page.on('request',r=>{if(r.url().includes('/auth/otp/verify'))verified++;});
 await page.route('**/api/auth/me',async r=>{if(me++<2)await r.fulfill({status:401,json:{code:'ACCESS_EXPIRED'}});else await r.continue();});await page.route('**/api/auth/refresh',async r=>{started=true;await hold;await r.fulfill({status:401,headers:{'Set-Cookie':'nk_access=; Max-Age=0; Path=/api; Secure; HttpOnly; SameSite=None; Partitioned'},json:{code:'UNAUTHENTICATED'}});});
 await page.goto('/login');await expect.poll(()=>started).toBe(true);await page.getByLabel('شماره موبایل',{exact:true}).fill(`0933${Date.now().toString().slice(-7)}`);const response=page.waitForResponse(r=>r.url().includes('/auth/otp/request'));await page.getByRole('button',{name:'ارسال کد تأیید'}).click();const {devCode}=await(await response).json();await page.locator('.otp-boxes input').first().fill(devCode);await page.getByRole('button',{name:'تأیید و ورود'}).click();await expect(page.getByRole('button',{name:'تأیید و ورود'})).toBeDisabled();expect(verified).toBe(0);release();await expect(page).toHaveURL(/\/panel$/);expect(verified).toBe(1);await page.reload();await expect(page).toHaveURL(/\/panel$/);
});

test('PWA offline screen never substitutes cached personal data or a successful payment',async({page,context,request})=>{
 const manifest=await(await request.get('/manifest.webmanifest')).json();expect(manifest.display).toBe('standalone');expect(manifest.lang).toBe('fa');await page.goto('/');await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);await page.goto('/panel/finance');await expect(page.getByRole('heading',{name:'اتصال به نیمکت برقرار نیست'})).toBeVisible();await expect(page.locator('body')).toContainText('هیچ رزرو یا پرداختی در حالت آفلاین تأیید نمی‌شود');await context.setOffline(false);
});

test('initial OTP focus never jumps back during rapid keyboard entry',async({page})=>{
 await page.goto('/login');await page.getByLabel('شماره موبایل',{exact:true}).fill(`0938${Date.now().toString().slice(-7)}`);const response=page.waitForResponse(r=>r.url().includes('/auth/otp/request'));await page.getByRole('button',{name:'ارسال کد تأیید',exact:true}).click();const otp=await(await response).json();expect(otp.devCode).toBeTruthy();await page.locator('.otp-boxes input').first().pressSequentially(otp.devCode,{delay:25});const values=await page.locator('.otp-boxes input').evaluateAll(nodes=>nodes.map(n=>(n as HTMLInputElement).value));expect(values.join('').replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776))).toBe(otp.devCode);await expect(page.getByRole('button',{name:'تأیید و ورود',exact:true})).toBeEnabled();await page.getByRole('button',{name:'تأیید و ورود',exact:true}).click();await expect(page).toHaveURL(/\/panel$/);
});
