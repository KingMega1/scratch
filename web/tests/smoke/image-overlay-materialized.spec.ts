import { test, expect, type Page, type Locator } from './fixtures';
import { readFileSync, mkdirSync } from 'node:fs';

const T='/media/p2/models/chery-tiggo-7-pro/01.webp';
const S='/media/p2/models/byd-sealion-6/01.jpg';
const overlay=JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8'));
const sealion=overlay.entries.find((e:{site_slug:string})=>e.site_slug==='byd-sealion-6').hero;

async function fit(img:Locator, src:string){
  await expect(img).toHaveCount(1);
  await expect(img).toHaveAttribute('src',src);
  await expect(img).toHaveAttribute('data-image-fit','contain');
  await img.scrollIntoViewIfNeeded();
  await expect.poll(()=>img.evaluate(i=>(i as HTMLImageElement).complete&&(i as HTMLImageElement).naturalWidth>0),{timeout:15000}).toBe(true);
  expect(await img.evaluate(i=>getComputedStyle(i).objectFit)).toBe('contain');
  expect(await img.evaluate(i=>((i as HTMLImageElement).naturalWidth/(i as HTMLImageElement).naturalHeight))).toBeGreaterThan(1);
}
async function noPageOverflow(page:Page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}
async function save(page:Page,project:string,name:string){
  if(process.env.SMOKE_SCREENSHOTS==='1'){
    mkdirSync('test-results/screens',{recursive:true});
    await page.screenshot({path:`test-results/screens/${project}-image-overlay-${name}.png`,fullPage:false});
  }
}
test.beforeEach(async({page},info)=>{
  await page.setViewportSize(info.project.name==='mobile'?{width:390,height:844}:{width:1440,height:900});
  expect(page.viewportSize()?.width).toBe(info.project.name==='mobile'?390:1440);
});
test('materialized AR Tiggo 7 Pro panorama contains whole image, no global label or duplicate',async({page},info)=>{
  expect((await page.goto('/ar/cars/chery-tiggo-7-pro'))?.ok()).toBe(true);
  const img=page.locator('.cd-media img.photo');
  await fit(img,T);
  expect(await img.evaluate(i=>(i as HTMLImageElement).naturalWidth/(i as HTMLImageElement).naturalHeight)).toBeCloseTo(3.2,1);
  await expect(page.locator('[data-model-id="chery-tiggo-7-pro"] > .ci-photo-credit[data-photo-scope="global_illustrative"]')).toHaveCount(0);
  await expect(page.locator('img[data-gallery-photo][src="'+T+'"]')).toHaveCount(0);
  await noPageOverflow(page);
  await save(page,info.project.name,'ar-tiggo');
});
test('materialized EN Sealion 6 contains image and exposes full licensed credit',async({page},info)=>{
  expect((await page.goto('/en/cars/byd-sealion-6'))?.ok()).toBe(true);
  await fit(page.locator('.cd-media img.photo'),S);
  await save(page,info.project.name,'en-sealion-hero');
  const credit=page.locator('[data-model-id="byd-sealion-6"] > .ci-photo-credit[data-photo-scope="global_illustrative"]');
  await expect(credit).toBeVisible();
  await expect(credit).toContainText('Illustrative model photo');
  await expect(credit).toContainText(sealion.attribution.author);
  await expect(credit).toContainText(sealion.attribution.license);
  await expect(credit).toContainText(sealion.attribution.changes.en);
  await expect(credit.locator('a').nth(0)).toHaveAttribute('href',sealion.attribution.source_url);
  await expect(credit.locator('a').nth(1)).toHaveAttribute('href',sealion.attribution.license_url);
  await credit.scrollIntoViewIfNeeded();
  await noPageOverflow(page);
  await save(page,info.project.name,'en-sealion-credit');
});
test('materialized AR Compare shows exact local and illustrative images; overflow is table-contained',async({page},info)=>{
  expect((await page.goto('/ar/compare?ids=chery-tiggo-7-pro,byd-sealion-6'))?.ok()).toBe(true);
  const local=page.locator('.cmp-car').filter({has:page.locator('img[src="'+T+'"]')});
  const foreign=page.locator('.cmp-car').filter({has:page.locator('img[src="'+S+'"]')});
  await fit(local.locator('img.photo'),T);
  await expect(local.locator('[data-photo-scope="global_illustrative"]')).toHaveCount(0);
  await save(page,info.project.name,'ar-compare-local');
  await fit(foreign.locator('img.photo'),S);
  const credit=foreign.locator('[data-photo-scope="global_illustrative"]');
  await expect(credit).toContainText('صورة توضيحية للموديل');
  await expect(credit).toContainText(sealion.attribution.author);
  await expect(credit.locator('a').nth(0)).toHaveAttribute('href',sealion.attribution.source_url);
  await expect(credit.locator('a').nth(1)).toHaveAttribute('href',sealion.attribution.license_url);
  await credit.scrollIntoViewIfNeeded();
  await noPageOverflow(page);
  await save(page,info.project.name,'ar-compare-illustrative');
});
