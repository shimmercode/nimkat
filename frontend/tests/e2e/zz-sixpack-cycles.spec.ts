import {test,expect,request as factory} from '@playwright/test';
import {adminSession} from '../helpers/admin-session';
const baseURL=process.env.TEST_BASE_URL||'http://localhost:5173';

/* Full lifecycle proof for the six approved builder capabilities (video, accordion,
   gallery, cta-media, contact-form, saved single blocks): create/save → edit/retrieve →
   delete/validation → public SSR → responsive → a11y → real backend wiring.
   Setup uses the real admin PUT/publish endpoints; interactions run in a real browser. */

const schemaFor=(rev:number)=>({schema:{root:{id:'root',type:'page',props:{title:'شش‌گانهٔ صفحه‌ساز'},style:{desktop:{},tablet:{},mobile:{}},children:[
 {id:'n-video',type:'video',props:{src:'https://www.aparat.com/video/video/embed/test-hash/test-key',ratio:'16/9',ariaLabel:'ویدیو شش‌گانه',heading:''},style:{desktop:{},tablet:{},mobile:{}}},
 {id:'n-acc',type:'accordion',props:{eyebrow:'',heading:'پرسش‌های متداول شش‌گانه',openFirst:true,items:[{q:'پرسش آزمایشی شش‌گانه؟',a:'پاسخ آزمایشی شش‌گانه.'},{q:'پرسش دوم شش‌گانه؟',a:'پاسخ دوم.'}]},style:{desktop:{},tablet:{},mobile:{}}},
 {id:'n-gallery',type:'gallery',props:{heading:'گالری شش‌گانه',layout:'grid',columns:3,images:[{src:'/favicon.ico',alt:'تصویر گالری یک'},{src:'/favicon.ico',alt:'تصویر گالری دو'}]},style:{desktop:{},tablet:{},mobile:{}}},
 {id:'n-cta',type:'cta-media',props:{eyebrow:'پیشنهاد ویژه',title:'دعوت شش‌گانه',text:'متن دعوت آزمایشی شش‌گانه.',buttonLabel:'شروع رزرو کلاس',buttonHref:'/classes',buttonVariant:'orange',image:'/favicon.ico',imageAlt:'تصویر دعوت شش‌گانه',imageSide:'left',tone:'green'},style:{desktop:{},tablet:{},mobile:{}}},
 {id:'n-contact',type:'contact-form',props:{eyebrow:'ارتباط با نیمکت',heading:'فرم تماس شش‌گانه',sub:'کارشناس‌های ما پاسخ می‌دهند.',submitLabel:'ارسال پیام'},style:{desktop:{},tablet:{},mobile:{}}}
]}},title:'شش‌گانهٔ صفحه‌ساز',revision:rev});

test('six-pack blocks: full create→publish→SSR→validate→edit→delete→saved-block cycle',async({browser,request})=>{
 test.setTimeout(150000);
 const admin=await adminSession(baseURL);
 const cur=await(await admin.api.get('/api/pages/sixpack-demo?preview=1',{headers:admin.headers})).json();
 // 1) create/save via the real write endpoint (revision-checked)
 const saved=await admin.api.put('/api/pages/sixpack-demo',{headers:admin.headers,data:schemaFor(cur.page?.revision||0)});
 expect(saved.ok()).toBeTruthy();
 const savedRev=(await saved.json()).page.revision;
 // 2) validation: XSS video source and XSS image source must be rejected
 expect((await admin.api.put('/api/pages/sixpack-demo',{headers:admin.headers,data:schemaFor(0)})).status()).toBe(409);
 const bad=await(await admin.api.put('/api/pages/sixpack-demo',{headers:admin.headers,data:{schema:{root:{id:'root',type:'page',props:{title:'x'},style:{desktop:{},tablet:{},mobile:{}},children:[{id:'n-bad',type:'video',props:{src:'javascript:alert(1)'},style:{desktop:{},tablet:{},mobile:{}}}]}},title:'x'}})).status();
 expect(bad).toBe(400);
 const badImg=await(await admin.api.put('/api/pages/sixpack-demo',{headers:admin.headers,data:{schema:{root:{id:'root',type:'page',props:{title:'x'},style:{desktop:{},tablet:{},mobile:{}},children:[{id:'n-badimg',type:'gallery',props:{images:[{src:'javascript:alert(1)',alt:'x'}]},style:{desktop:{},tablet:{},mobile:{}}}]}},title:'x'}})).status();
 expect(badImg).toBe(400);
 // 3) publish → public SSR shows every block
 expect((await admin.api.post('/api/pages/sixpack-demo/publish',{headers:admin.headers,data:{revision:savedRev}})).ok()).toBeTruthy();
 const html=await(await request.get('/p/sixpack-demo')).text();
 expect(html).toContain('پرسش‌های متداول شش‌گانه');
 expect(html).toContain('ویدیو شش‌گانه');
 expect(html).toContain('گالری شش‌گانه');
 expect(html).toContain('دعوت شش‌گانه');
 expect(html).toContain('فرم تماس شش‌گانه');
 expect(html).toContain('aria-expanded="true"');
 expect(html).not.toContain('javascript:');
 // 4) public page: a11y + responsive + interactive accordion + real contact submit
 const ctx=await browser.newContext({viewport:{width:1280,height:900}});
 const p=await ctx.newPage();
 await p.goto('/p/sixpack-demo');
 const q1=p.getByRole('button',{name:'پرسش آزمایشی شش‌گانه؟'});
 await expect(q1).toHaveAttribute('aria-expanded','true');
 await q1.click();await expect(q1).toHaveAttribute('aria-expanded','false');
 expect(p.getByTitle('ویدیو شش‌گانه')).toBeTruthy();
 expect(await p.locator('.nk-video-embed iframe[title="ویدیو شش‌گانه"]').count()).toBe(1);
 expect(await p.locator('img[alt="تصویر گالری یک"]').count()).toBeGreaterThan(0);
 await p.getByLabel('نام و نام خانوادگی').fill('آزمون‌گر شش‌گانه');
 await p.getByLabel('متن پیام').fill('این پیام آزمایشی چرخهٔ کامل فرم تماس صفحه‌ساز است.');
 const contact=p.waitForResponse(r=>r.url().endsWith('/api/contact')&&r.request().method()==='POST');
 await p.getByRole('button',{name:'ارسال پیام',exact:true}).click();
 expect((await contact).status()).toBe(200);
 await expect(p.getByRole('status').filter({hasText:'پیام شما با موفقیت ثبت شد'})).toBeVisible();
 // validation (client-side): short message must never reach the backend
 await p.reload();
 await p.getByLabel('نام و نام خانوادگی').fill('ک');
 await p.getByLabel('متن پیام').fill('کوتاه');
 await p.getByRole('button',{name:'ارسال پیام',exact:true}).click();
 await expect(p.getByRole('status').filter({hasText:'پیام شما با موفقیت ثبت شد'})).toHaveCount(0);
 // responsive @320
 await p.setViewportSize({width:320,height:740});
 await p.waitForTimeout(250);
 expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2)).toBeTruthy();
 await ctx.close();
 // 5) editor UI: edit accordion heading → save → publish → SSR updated; saved-block add → delete duplicate → SSR restored
 const ec=await browser.newContext({baseURL});
 await ec.addCookies(admin.cookies);
 const ep=await ec.newPage();
 const tplName=`بلوک آزمایشی شش‌گانه ${Date.now().toString(36)}`;
 ep.on('dialog',d=>d.accept(tplName));
 await ep.goto('/editor/sixpack-demo');
 await expect(ep.locator('.ed-page-select')).toBeVisible();
 const accRow=ep.locator('.layer-row').filter({hasText:'آکاردئون پرسش‌وپاسخ'});
 await accRow.first().click();
 await ep.getByLabel('عنوان (اختیاری)',{exact:true}).fill('عنوان ویرایش‌شدهٔ شش‌گانه');
 await ep.locator('.ed-topbar').getByRole('button',{name:'ذخیره',exact:true}).click();
 await expect(ep.locator('.nimkat-toast').last()).toContainText('ذخیره شد');
 await ep.locator('.ed-topbar').getByRole('button',{name:'انتشار',exact:true}).click();
 await expect(ep.locator('.nimkat-toast').last()).toContainText('منتشر شد');
 await expect(ep.locator('.ed-status')).toContainText('منتشرشده');
 const edited=await(await request.get('/p/sixpack-demo')).text();
 expect(edited).toContain('عنوان ویرایش‌شدهٔ شش‌گانه');
 // saved single block: save selection → appears in library → re-adds a copy
 await ep.getByRole('button',{name:'ذخیرهٔ بلوک',exact:true}).click();
 await expect(ep.locator('.nimkat-toast').last()).toContainText('بلوک ذخیره شد');
 await expect(ep.locator('.lib-saved').getByText(tplName)).toBeVisible();
 const before=await ep.locator('.layer-row').filter({hasText:'آکاردئون پرسش‌وپاسخ'}).count();
 await ep.locator('.lib-saved').filter({hasText:tplName}).getByRole('button',{name:'افزودن',exact:true}).first().click();
 await expect(ep.locator('.layer-row').filter({hasText:'آکاردئون پرسش‌وپاسخ'})).toHaveCount(before+1);
 // delete the duplicated node via the layer ✕ control, save+publish, SSR count returns to one
 const rows=ep.locator('.layer-row').filter({hasText:'آکاردئون پرسش‌وپاسخ'});
 await rows.last().locator('button[title="حذف"]').click();
 await expect(rows).toHaveCount(before);
 await ep.locator('.ed-topbar').getByRole('button',{name:'ذخیره',exact:true}).click();
 await expect(ep.locator('.nimkat-toast').last()).toContainText('ذخیره شد');
 await ep.locator('.ed-topbar').getByRole('button',{name:'انتشار',exact:true}).click();
 await expect(ep.locator('.nimkat-toast').last()).toContainText('منتشر شد');
 const restored=await(await request.get('/p/sixpack-demo')).text();
 expect(restored).toContain('عنوان ویرایش‌شدهٔ شش‌گانه');
 await ep.close();
 await ec.close();
 // exactly one accordion instance survived the delete (DOM-level check; HTML string would also match the flight payload)
 const vc=await browser.newContext({viewport:{width:1280,height:900}});
 const vp=await vc.newPage();
 await vp.goto('/p/sixpack-demo');
 await expect(vp.locator('.faq-item').first()).toContainText('پرسش آزمایشی شش‌گانه');
 expect(await vp.locator('h2').filter({hasText:'عنوان ویرایش‌شدهٔ شش‌گانه'}).count()).toBe(1);
 expect(await vp.locator('.faq-q').count()).toBe(2);
 await vc.close();
 // 6) template deletion stays an API capability (recorded limitation: no UI button); clean up every leftover copy
 const tpls=(await(await admin.api.get('/api/templates',{headers:admin.headers})).json()).templates.filter((t:any)=>t.name.startsWith('بلوک آزمایشی شش‌گانه'));
 expect(tpls.length).toBeGreaterThanOrEqual(1);
 for(const t of tpls)expect((await admin.api.delete(`/api/templates/${t.id}`,{headers:admin.headers})).ok()).toBeTruthy();
 await admin.api.dispose();
});
