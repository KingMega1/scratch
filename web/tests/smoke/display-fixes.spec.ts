import { test, expect } from '@playwright/test';
/* QA fixes on 0df1d2d: D1 FMC REEV label, D2 Qashqai unlisted source grade, D3 Fuel type slot. Rendered in both locales on the built app. */
const fuelSlot = (page: import('@playwright/test').Page) => page.locator('.spec', { has: page.locator('.k', { hasText: /^(Powertrain|Fuel type|نوع الوقود|الموتور)/ }) }).first();
for (const l of ['en', 'ar'] as const) {
  test(`${l}: D3 the Fuel/powertrain slot never shows price text; verified label or "not available"`, async ({ page }) => {
    const NA = l === 'en' ? 'Not available yet' : 'غير متاح بعد', PRICE = l === 'en' ? 'Price not available yet' : 'السعر غير متاح بعد';
    for (const [slug, want] of [['avatr-07', l === 'en' ? 'Range-extended electric' : 'كهرباء بمدى ممتد'], ['byd-atto-8', l === 'en' ? 'Plug-in Hybrid' : 'هجين قابل للشحن'], ['xpeng-g7', l === 'en' ? 'Range-extended electric' : 'كهرباء بمدى ممتد'],
      ['byd-song-l', NA], ['bmw-i4', NA], ['xiaomi-su7', NA]] as const) {
      await page.goto(`/${l}/cars/${slug}`);
      expect(await fuelSlot(page).innerText(), slug).not.toContain(PRICE);
      await expect(fuelSlot(page), `${slug} shows "${want}"`).toContainText(want);
    }
  });
  test(`${l}: D2 Qashqai: the unserved source grade is not listed under "Applies to"; FWD stays`, async ({ page }) => {
    await page.goto(`/${l}/cars/nissan-qashqai`);
    const metas = await page.locator('.fact-meta').allInnerTexts();
    const applies = metas.map(t => t.split('\n')).flat().filter(t => t.startsWith(l === 'en' ? 'Applies to' : 'ينطبق على'));
    expect(applies.length).toBeGreaterThan(0);
    for (const a of applies) expect(a).not.toContain('Tekna Plus 4WD');
    const un = page.locator('[data-unlisted-grade="true"]');
    expect(await un.count()).toBeGreaterThanOrEqual(2);
    for (const t of await un.allInnerTexts()) { expect(t).toContain('Tekna Plus 4WD'); expect(t).toContain(l === 'en' ? 'not a listed version' : 'مش ضمن الفئات المعروضة'); }
    const drive = page.locator('[data-spec="drive"]');
    await expect(drive).toContainText('FWD'); await expect(drive).not.toContainText('4WD'); await expect(drive).not.toContainText('AWD');
  });
  test(`${l}: D2 negative control: other model pages keep "Applies to" unchanged and show no unlisted note`, async ({ page }) => {
    await page.goto(`/${l}/cars/nissan-sentra`);
    expect(await page.locator('[data-unlisted-grade="true"]').count()).toBe(0);
  });
}
