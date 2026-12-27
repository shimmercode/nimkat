import {adminSession} from '../helpers/admin-session';
import {createFixtureProfile,approveFixtureTeacher,ensurePublishedAgreement,restoreUnpublishedAgreement,fixtureMobile,newFixtureTag,createParentFixture,cleanupParentFixture} from '../helpers/nondemo-teacher';
import {test,expect,request as factory} from '@playwright/test';
const baseURL=process.env.TEST_BASE_URL||'http://localhost:5173';
async function login(mobile:string,role='student'){if(mobile==='09120000000')return adminSession(baseURL);
 const api=await factory.newContext({baseURL});const otp=await(await api.post('/api/auth/otp/request',{data:{mobile}})).json();expect(otp.devCode,'Only a disposable development database may run this test').toBeTruthy();expect((await api.post('/api/auth/otp/verify',{data:{mobile,code:otp.devCode,role}})).ok()).toBeTruthy();const cookies=(await api.storageState()).cookies;return {api,cookies,headers:{'X-CSRF-Token':cookies.find(c=>c.name==='nk_csrf')!.value},user:(await(await api.get('/api/auth/me')).json()).user};
}
test('parent OTP opens a separate panel; child grants selected scopes and revokes access through the real UI',async({browser})=>{
 const suffix=Date.now().toString().slice(-7),student=await login('0926'+suffix),sc=await browser.newContext({baseURL,viewport:{width:320,height:740}}),pc=await browser.newContext({baseURL,viewport:{width:375,height:812}});await sc.addCookies(student.cookies);const child=await sc.newPage(),parent=await pc.newPage();const parentTag=newFixtureTag('parent'+suffix);
 try{
  // The product never creates a parent account publicly. The parent user is provisioned by the disposable-DB
  // fixture (unlinked), then signs in through the real OTP route; the access link is created by the real invitation.
  const fx=createParentFixture(parentTag,student.user.id,{unlinked:true});
  await parent.goto('/login');await parent.getByRole('button',{name:'والدین',exact:true}).click();await parent.getByLabel('شماره موبایل',{exact:true}).fill(fx.mobile);const otpResponse=parent.waitForResponse(r=>r.url().includes('/auth/otp/request'));await parent.getByRole('button',{name:'ارسال کد تأیید',exact:true}).click();const otp=await(await otpResponse).json();await parent.locator('.otp-boxes input').first().fill(otp.devCode);await parent.getByRole('button',{name:'تأیید و ورود',exact:true}).click();await expect(parent).toHaveURL(/\/parent$/);await expect(parent.getByRole('heading',{name:'پنل مستقل والد',exact:true})).toBeVisible();await parent.reload();await expect(parent.getByRole('heading',{name:'پنل مستقل والد',exact:true})).toBeVisible();
  await child.goto('/panel/family');await child.getByRole('checkbox',{name:'گزارش‌های تحصیلی',exact:true}).check();await child.getByRole('checkbox',{name:/با اشتراک‌گذاری/}).check();await child.getByRole('button',{name:'ساخت دعوت ۳۰ دقیقه‌ای',exact:true}).click();const token=child.getByLabel('کد دعوت',{exact:true});await expect(token).toHaveValue(/^[A-Za-z0-9_-]{32}$/);await parent.getByLabel('کد دعوت یک‌بارمصرف شاگرد',{exact:true}).fill(await token.inputValue());await parent.getByRole('button',{name:'پذیرفتن دعوت',exact:true}).click();await expect(parent.getByRole('status')).toContainText('تغییر با موفقیت ثبت شد');await parent.getByRole('button',{name:'مشاهدهٔ اطلاعات مجاز',exact:true}).click();await expect(parent.getByRole('heading',{name:'گزارش‌های تحصیلی مجاز',exact:true})).toBeVisible();await expect(parent.getByRole('heading',{name:'برنامهٔ جلسات',exact:true})).toHaveCount(0);await expect(parent.getByText('هنوز گزارش معتبر مدرس ثبت نشده است.',{exact:true})).toBeVisible();
  const shared=await parent.evaluate(async id=>await(await fetch(`/api/parent/students/${id}`)).json(),student.user.id);expect(shared.scopes).toEqual(['reports']);expect(shared.occurrences).toEqual([]);expect(shared.wallet).toBeUndefined();expect(await parent.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();expect(await child.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  await child.reload();await child.getByRole('button',{name:'لغو دسترسی',exact:true}).click();await expect(child.getByRole('status')).toContainText('تغییر با موفقیت ثبت شد');expect(await parent.evaluate(async id=>(await fetch(`/api/parent/students/${id}`)).status,student.user.id)).toBe(404);await parent.reload();await expect(parent.getByRole('button',{name:'مشاهدهٔ اطلاعات مجاز',exact:true})).toHaveCount(0);await parent.goto('/panel');await expect(parent).toHaveURL(/\/parent$/);await parent.goto('/parent/files');await expect(parent.getByText('هنوز جلسهٔ مجازی برای فایل آموزشی ثبت نشده است.',{exact:false})).toBeVisible();
 }finally{await student.api.dispose();await sc.close();await pc.close();cleanupParentFixture(parentTag);}
});
test('admin analytics uses live ledger definitions and student publication consent starts empty',async({browser})=>{
 const admin=await login('09120000000'),student=await login('0928'+Date.now().toString().slice(-7));const ac=await browser.newContext({baseURL,viewport:{width:390,height:844}}),sc=await browser.newContext({baseURL,viewport:{width:320,height:740}});await ac.addCookies(admin.cookies);await sc.addCookies(student.cookies);const page=await ac.newPage(),child=await sc.newPage();
 try{await page.goto('/admin/analytics');await expect(page.getByRole('heading',{name:'تعریف دقیق شاخص‌ها',exact:true})).toBeVisible();await expect(page.getByText(/مخرج فقط خریدارانی/)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();await child.goto('/panel/reviews');await expect(child.getByText('نظرسنجی ثبت‌شده‌ای برای این صفحه وجود ندارد.',{exact:true})).toBeVisible();expect((await student.api.get('/api/admin/analytics')).status()).toBe(403);await page.goto('/admin/reviews');await expect(page.getByRole('heading',{name:'بررسی انتشار رضایت‌ها',exact:true})).toBeVisible();}finally{await admin.api.dispose();await student.api.dispose();await ac.close();await sc.close();}
});
test('public teacher SSR no longer invents reviews or verified counts (hidden fixture negative + approved fixture control)',async({browser})=>{
 test.setTimeout(120000);
 const admin=await adminSession(baseURL);
 // Negative: an UNAPPROVED non-demo profile must stay hidden. Control: a REAL-approved non-demo profile renders the honest review section.
 const hidden=createFixtureProfile(newFixtureTag('nsh')),approved=createFixtureProfile(newFixtureTag('nsa'));
 const agreementState=await ensurePublishedAgreement(admin);
 try{
  await approveFixtureTeacher(baseURL,admin,approved.teacherId,fixtureMobile(),'zz-next-ssr');
  const ctx=await browser.newContext({baseURL,javaScriptEnabled:false,viewport:{width:375,height:812}});
  try{
   const page=await ctx.newPage();
   const hiddenResponse=await page.goto(`/teachers/${hidden.teacherId}`);
   expect(hiddenResponse?.status()).toBe(404);
   await expect(page.getByRole('heading',{name:'رضایت‌های منتشرشدهٔ شاگردها',exact:true})).toHaveCount(0);
   await expect(page.getByText('زهرا کریمی',{exact:true})).toHaveCount(0);
   await expect(page.getByText('همه‌ی ۳۲۰ نظر',{exact:true})).toHaveCount(0);
   await page.goto(`/teachers/${approved.teacherId}`);
   await expect(page.getByRole('heading',{name:'رضایت‌های منتشرشدهٔ شاگردها',exact:true})).toBeVisible();
   await expect(page.getByText(/نمایندهٔ همهٔ نظرات یا رتبه‌بندی بی‌طرفانه نیست/)).toBeVisible();
   await expect(page.getByText('زهرا کریمی',{exact:true})).toHaveCount(0);
   await expect(page.getByText('همه‌ی ۳۲۰ نظر',{exact:true})).toHaveCount(0);
  }finally{await ctx.close();}
 }finally{
  if(agreementState.changed)await restoreUnpublishedAgreement(admin);
  await admin.api.dispose();
 }
});
