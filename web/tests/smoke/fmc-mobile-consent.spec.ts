import { test, expect } from '@playwright/test';

for (const width of [320,390,393]) for(const locale of ['ar','en'] as const) for(const consent of ['present','declined'] as const){
  test(`FMC mobile ${width} ${locale} consent ${consent}: real click targets, no layout zoom`,async({page}, info)=>{
    test.skip(info.project.name!=='mobile','mobile touch viewport regression');
    test.setTimeout(120_000);
    const ar=locale==='ar';
    await page.setViewportSize({width,height:844});
    const banner=page.locator('[data-consent="banner"]');
    const noOverflow=async()=>expect(await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,inner:innerWidth}))).toEqual({w:width,scroll:width,inner:width});
    await page.goto(`/${locale}/find-my-car`);
    await expect(banner).toBeVisible();
    // Notice visible on initial screen, all consent choices reachable before any choice.
    await expect(banner).toBeInViewport();
    const accept=page.getByRole('button',{name:ar?'موافق على الكل':'Accept all',exact:true});
    const reject=page.getByRole('button',{name:ar?'ارفض غير الضروري':'Reject non-essential',exact:true});
    await accept.click({trial:true}); await reject.click({trial:true}); // real hit-testing, no consent change
    if(consent==='declined') {await reject.click(); await expect(banner).toHaveCount(0);}
    await page.locator('#fmc-brief').fill(ar?'عايز عربية عالية في حدود 2.2 مليون.':'Family SUV around EGP 2 million, hybrid preferred');
    await noOverflow();
    await page.locator('[data-fmc="go"]').click();
    for(let i=0;i<12;i++){
      if(await page.locator('.fmc').getAttribute('data-fmc-view')==='summary')break;
      const q=page.locator('.fmc-question');await expect(q).toBeVisible();await noOverflow();
      const step=await q.locator('.label-mono').first().textContent();
      const skip=q.locator('.fmc-actions .link-btn');
      if(await skip.count()){
        await q.locator('.fmc-actions .btn-primary').click({trial:true});
        await skip.click({trial:true});
        await skip.click();
      } else if(await q.locator('.budget-card').count()) await q.locator('.fmc-actions .btn-primary').click();
      else await q.locator('.opt').first().click();
      await expect.poll(()=>page.evaluate(prev=>document.querySelector('.fmc')?.getAttribute('data-fmc-view')!=='q'||document.querySelector('.fmc-question .label-mono')?.textContent!==prev,step),{timeout:20000}).toBe(true);
    }
    await expect(page.locator('#fmc-s-h')).toBeVisible();await noOverflow();
    if(consent==='present')await expect(banner).toHaveCount(1); // never auto-accept or dismiss
    await page.locator('[data-fmc="confirm"]').click();
    await expect(page.locator('.fmc-result')).toBeVisible({timeout:30000});await noOverflow();
    await expect(page.locator('.fmc-result [data-model-id]').first()).toBeVisible();
    const cookies=await page.context().cookies();
    // Do not require analytics cookies, regardless of browser settings. The consent banner must not silently choose consent.
    if(consent==='present') { await expect(banner).toHaveCount(1); expect(cookies.some(c=>c.name==='_ga')).toBe(false); }
    await page.screenshot({path:info.outputPath('result.png'),fullPage:true});
  });
}
