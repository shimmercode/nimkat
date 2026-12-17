import {test,expect} from '@playwright/test';

/* M43 (B-42-05): admin account enable/disable through the real UI —
   role gate, disable blocks new logins with a clear message, old sessions are revoked
   (a dead session falls back to the login page), re-enable restores access.
   Runs against the shared production server; dynamic mobiles keep it repeatable. */

async function login(page:import('@playwright/test').Page,mobile:string){
  await page.goto('/login');
  await page.getByLabel('شماره موبایل',{exact:true}).fill(mobile);
  const response=page.waitForResponse(r=>r.url().includes('/auth/otp/request'));
  await page.getByRole('button',{name:'ارسال کد تأیید'}).click();
  const otp=await(await response).json();expect(otp.devCode).toBeTruthy();
  const boxes=page.locator('.otp-boxes input');await expect(boxes).toHaveCount(5);
  for(let i=0;i<5;i++)await boxes.nth(i).fill(otp.devCode[i]);
  await page.getByRole('button',{name:'تأیید و ورود'}).click();
  // Wait for the session to actually land before the caller navigates (cookie race).
  await page.waitForURL(/\/(panel|admin)/,{timeout:20000});
}

test('admin can disable and re-enable an account; disabled users lose sessions and login',async({browser})=>{
  const stamp=Date.now().toString().slice(-9);
  const studentMobile=`0936${stamp.slice(-7)}`;

  // --- student registers by logging in once (baseline access) ---
  const studentCtx=await browser.newContext();
  const student=await studentCtx.newPage();
  await login(student,studentMobile);
  await expect(student).toHaveURL(/\/panel$/);

  // --- non-admins are bounced off /admin/users ---
  await student.goto('/admin/users');
  await expect(student).toHaveURL(/\/$/);

  // --- admin disables the student from the users table ---
  const adminCtx=await browser.newContext();
  const admin=await adminCtx.newPage();
  admin.on('dialog',d=>d.accept());
  await login(admin,'09120000000');
  await admin.goto('/admin/users');
  await expect(admin.getByRole('heading',{name:'کاربران و دسترسی'})).toBeVisible();
  const row=admin.getByRole('row',{name:new RegExp(studentMobile)});
  await expect(row).toBeVisible();
  await row.getByRole('button',{name:'غیرفعال‌سازی'}).click();
  await expect(admin.getByRole('status')).toContainText('حساب غیرفعال شد');
  await expect(row.getByText('غیرفعال')).toBeVisible();

  // --- the student's live session was revoked: /panel falls back to the login page ---
  await student.goto('/panel');
  await expect(student).toHaveURL(/\/login/,{timeout:20000});

  // --- a fresh login attempt is refused with the explicit disabled message ---
  await student.getByLabel('شماره موبایل',{exact:true}).fill(studentMobile);
  const req=student.waitForResponse(r=>r.url().includes('/auth/otp/request'));
  await student.getByRole('button',{name:'ارسال کد تأیید'}).click();
  const otp=await(await req).json();
  const boxes=student.locator('.otp-boxes input');
  for(let i=0;i<5;i++)await boxes.nth(i).fill(otp.devCode[i]);
  await student.getByRole('button',{name:'تأیید و ورود'}).click();
  await expect(student.locator('body')).toContainText('غیرفعال',{timeout:20000});

  // --- admin re-enables; the student can log in again ---
  await admin.reload();
  const row2=admin.getByRole('row',{name:new RegExp(studentMobile)});
  await row2.getByRole('button',{name:'فعال‌سازی'}).click();
  await expect(admin.getByRole('status')).toContainText('حساب فعال شد');
  await login(student,studentMobile);
  await expect(student).toHaveURL(/\/panel$/);

  await studentCtx.close();await adminCtx.close();
});
