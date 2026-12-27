import {test,expect} from '@playwright/test';

test('21st navigation: desktop mega menu supports keyboard and real course filtering',async({page})=>{
 await page.goto('/');
 const trigger=page.getByRole('button',{name:'کلاس‌ها و اساتید',exact:true});
 await trigger.focus();await page.keyboard.press('Enter');
 const menu=page.locator('.nk-mega-menu');await expect(menu).toBeVisible();
 await expect(menu.getByRole('link',{name:/کلاس خصوصی/})).toHaveAttribute('href','/classes?kind=خصوصی');
 await page.keyboard.press('Escape');await expect(menu).toBeHidden();await expect(trigger).toBeFocused();
 await page.keyboard.press('Enter');await expect(menu).toBeVisible();await menu.getByRole('link',{name:/کلاس گروهی/}).click();
 await expect(page).toHaveURL(/classes\?kind=/);const kindGroup=page.locator('[role="group"][aria-label="نوع کلاس"]');await kindGroup.first().waitFor({state:'attached',timeout:15000}).catch(()=>{});if(await kindGroup.count()===0){const d=await page.evaluate(()=>({path:location.pathname+location.search,groups:[...document.querySelectorAll('[role=group]')].map(e=>e.getAttribute('aria-label')),strip:document.querySelectorAll('.search-strip').length,segmented:document.querySelectorAll('.segmented').length,h1:(document.querySelector('h1')?.textContent||'').slice(0,80),main:(document.querySelector('main')?.textContent||'').replace(/\s+/g,' ').slice(0,160)}));throw new Error('CLASSES_DOM '+JSON.stringify(d));}await expect(kindGroup.first().getByRole('button',{name:'کلاس گروهی',exact:true})).toHaveAttribute('aria-pressed','true');
});

test('21st mobile sheet traps focus, closes on Escape and navigates at narrow and landscape widths',async({page})=>{
 for(const size of [{width:320,height:640},{width:390,height:844},{width:844,height:390}]){
  await page.setViewportSize(size);await page.goto('/blog');
  const trigger=page.getByRole('button',{name:'فهرست صفحات'});await trigger.click();
  const sheet=page.getByRole('dialog',{name:'روی نیمکت، جا داری.'});await expect(sheet).toBeVisible();
  const box=await sheet.boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.y+box!.height).toBeLessThanOrEqual(size.height);
  await page.getByRole('button',{name:'بستن فهرست'}).focus();await page.keyboard.press('Shift+Tab');
  await expect(sheet.locator(':focus')).toHaveCount(1);
  expect(await sheet.evaluate(e=>getComputedStyle(e).fontFamily)).toContain('YekanBakh');
  await page.keyboard.press('Escape');await expect(sheet).toBeHidden();await expect(trigger).toBeFocused();
  await trigger.click();await page.getByRole('dialog').getByRole('link',{name:'کلاس خصوصی',exact:true}).click();
  await expect(page).toHaveURL(/classes\?kind=/);await expect(page.getByRole('dialog')).toBeHidden();
 }
});

test('21st brand adaptations retain Yekan, tokens, functional CTA/footer and reduced motion',async({page})=>{
 // Aligned to the real homepage (Home.jsx legacy markup, no published schema): hero is section.hero,
 // section headings are .section-title, the footer is .site-footer with h4 headings.
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const width of [320,390,768,1100,1280,1440,1920]){
  await page.setViewportSize({width,height:900});await page.goto('/');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  for(const selector of ['.nk-header','.hero h1','.hero-search select','.section-title','.site-footer h4']){
   expect(await page.locator(selector).first().evaluate(e=>getComputedStyle(e).fontFamily)).toContain('YekanBakh');
  }
  const orange=page.locator('a.btn-orange',{hasText:'شروع رزرو کلاس با این اساتید'});
  expect(await orange.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color}))).toEqual({bg:'rgb(242, 138, 61)',color:'rgb(23, 33, 30)'});
  await expect(orange).toHaveAttribute('href','/classes');
 }
 await expect(page.getByRole('navigation',{name:'منوی اصلی'}).getByRole('link',{name:'نیم‌چت',exact:true})).toHaveAttribute('href','/login?next=/panel/chat');
 // No dead anchors in the real footer.
 await expect(page.locator('.site-footer a[href="#"]')).toHaveCount(0);
 // RSS is a real blog-page control (not a footer link in the current product).
 await page.goto('/blog');
 await expect(page.getByRole('link',{name:/RSS مجله/})).toHaveAttribute('href','/rss.xml');
 // Support is the real global launcher on public pages; its dialog has the stable id from aria-controls.
 await page.goto('/');
 await page.getByRole('button',{name:'باز کردن پشتیبانی نیمکت'}).click();
 await expect(page.locator('#nimkat-support-dialog')).toBeVisible();
 await expect(page.locator('#nimkat-support-dialog')).toContainText('دستیار هوشمند نیمکت');
 await page.getByRole('button',{name:'بستن پشتیبانی'}).click();
});
