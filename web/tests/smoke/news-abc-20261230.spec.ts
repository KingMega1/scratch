import { test, expect } from './fixtures';

const ART = {
  A: { slug: 'sedans-under-900k-egypt-december-2026', type: 'Article', h1: { ar: 'ميزانيتك 900 ألف جنيه؟ 5 سيدان تقارن بينهم قبل الحجز', en: 'EGP 900,000 budget? Five sedans to compare before booking' },
    title: { ar: '5 سيدان تحت 900 ألف جنيه في مصر | ديسمبر 2026', en: '5 Sedans Under EGP 900K in Egypt | Dec 2026' }, models: ['chery-arrizo-5', 'baic-u5-plus', 'chevrolet-optra', 'nissan-sunny', 'mg-5'], facts: ['715,000', '760,000', '750,000', '784,900', '820,000', '899,990'] },
  B: { slug: 'car-warranty-egypt-5-or-6-years', type: 'Article', h1: { ar: 'ضمان العربية 5 سنين ولا 6؟ اسأل عن الكيلومترات قبل المدة', en: 'Five or six years of car warranty? Check the kilometres before the years' },
    title: { ar: 'ضمان السيارات في مصر: 5 سنين ولا 6؟', en: 'Egypt Car Warranty Guide | 5 or 6 Years?' }, models: ['chevrolet-optra', 'nissan-sunny', 'soueast-s-05', 'jetour-x70', 'mg-gt'], facts: ['150,000'] },
  C: { slug: 'egypt-first-registrations-selected-models-sep2025-aug2026', type: 'Article', h1: { ar: '18,124 ترخيص للصني مقابل 8,672 للإلنترا: هل ده يحدد عربيتك؟', en: '18,124 Sunny vs 8,672 Elantra first registrations: should that decide your next car?' },
    title: { ar: 'أول ترخيص لـ10 موديلات مختارة في مصر | 2025–2026', en: 'Egypt First Registrations: 10 Selected Models, 2025–26' }, models: ['nissan-sunny', 'hyundai-elantra', 'mg-zs', 'chevrolet-optra', 'kia-sportage', 'toyota-corolla', 'hyundai-tucson', 'mg-5', 'chery-arrizo-5', 'soueast-s-05'], facts: ['18,124', '8,672', '6,861', '6,427', '6,345', '5,598', '5,212', '4,472', '4,438', '4,369'] },
} as const;
const decode = (s: string) => s.replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');

for (const [key, a] of Object.entries(ART)) for (const l of ['ar', 'en'] as const) {
  test.describe(`${key} /${l}/news/${a.slug}`, () => {
    test('200, lang/dir, title, description, canonical, reciprocal hreflang, noindex off production, OG', async ({ request }) => {
      const res = await request.get(`/${l}/news/${a.slug}`);
      expect(res.status()).toBe(200);
      const html = await res.text();
      expect(html).toContain(`<html lang="${l}" dir="${l === 'ar' ? 'rtl' : 'ltr'}"`);
      expect(decode(html)).toContain(`<title>${a.title[l]} | `);
      expect(html).toMatch(/<meta name="description" content="[^"]{40,}"/);
      expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*/${l}/news/${a.slug}"`));
      for (const h of ['ar', 'en', 'x-default']) expect(html).toMatch(new RegExp(`<link rel="alternate" hrefLang="${h}" href="[^"]*/${h === 'x-default' ? 'ar' : h}/news/${a.slug}"`, 'i'));
      expect(html).toMatch(/<meta name="robots" content="noindex/);
      expect(html).toMatch(/<meta property="og:type" content="article"/);
      expect(html).toContain(`<h1 class="h-page">${a.h1[l]}`.replace(/&/g, '&amp;'));
    });
    test('Article + BreadcrumbList JSON-LD only when published, no offers/price, no image', async ({ request }) => {
      const html = await (await request.get(`/${l}/news/${a.slug}`)).text();
      const lds = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
      const art = lds.find(x => x['@type'] === a.type), bc = lds.find(x => x['@type'] === 'BreadcrumbList');
      if (key !== 'A') { expect(art).toBeUndefined(); expect(bc).toBeUndefined(); return; }
      expect(art, 'Article JSON-LD').toBeTruthy(); expect(bc, 'BreadcrumbList JSON-LD').toBeTruthy();
      expect(art.inLanguage).toBe(l); expect(art.datePublished).toBe('2026-12-30'); expect(art.dateModified).toBe('2026-12-30');
      expect(art.publisher.name).toBe('CarIndexed'); expect(art.author.name).toBe('CarIndexed');
      expect(art.mainEntityOfPage).toContain(`/${l}/news/${a.slug}`); expect((art.image ?? []).length).toBe(0);
      expect(JSON.stringify(art)).not.toMatch(/"(offers?|price|priceCurrency|aggregateRating|review)"/i);
      expect(bc.itemListElement.length).toBe(2); expect(bc.itemListElement[1].item).toContain(`/${l}/news/${a.slug}`);
      expect(lds.some(x => x['@type'] === 'FAQPage')).toBe(false);
    });
    test('exact facts, FAQ in body, no image, model + Compare + Find My Car links resolve', async ({ request }) => {
      const html = await (await request.get(`/${l}/news/${a.slug}`)).text();
      const text = decode(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' '));
      for (const f of a.facts) expect(text, f).toContain(f);
      expect(text).toContain(l === 'ar' ? 'أسئلة سريعة' : 'FAQ');
      expect(text).not.toMatch(/[٠-٩]/);
      expect(html).not.toMatch(new RegExp(`<img[^>]*${a.slug}`));
      const hrefs = new Set([...html.matchAll(/<a [^>]*href="(\/[^"#?]*)"/g)].map(x => x[1]));
      for (const m of a.models) expect(hrefs.has(`/${l}/cars/${m}`), m).toBe(true);
      expect(hrefs.has(`/${l}/find-my-car`)).toBe(true);
      expect(hrefs.has(key === 'C' ? `/${l}/methodology` : `/${l}/compare`)).toBe(true);
      for (const h of hrefs) if (h.startsWith(`/${l}`)) expect((await request.get(h)).status(), h).toBe(200);
      expect(html).toContain('<table');
      expect(html).toContain('<caption');
      expect(html).toContain('scope="col"');
      expect(html).toContain('scope="row"');
    });
  });
}

test('A listed in sitemap; B/C visible as preview drafts only, type filters preserve all types', async ({ request }) => {
  for (const l of ['ar', 'en']) {
    const all = await (await request.get(`/${l}/news`)).text();
    for (const a of Object.values(ART)) expect(all).toContain(`/${l}/news/${a.slug}`);
    expect(await (await request.get(`/${l}/news?type=guide`)).text()).toContain(`/${l}/news/${ART.A.slug}`);
    expect(await (await request.get(`/${l}/news?type=insight`)).text()).toContain(`/${l}/news/${ART.C.slug}`);
  }
  const sm = await (await request.get('/sitemap.xml')).text();
  for (const l of ['ar', 'en']) { expect(sm).toContain(`/${l}/news/${ART.A.slug}`); expect(sm).not.toContain(`/${l}/news/${ART.B.slug}`); expect(sm).not.toContain(`/${l}/news/${ART.C.slug}`); }
});

for(const l of ['ar','en'] as const)for(const [key,a] of Object.entries(ART)){
 test(`390px ${key}/${l}: semantic structured table, all rows visible through local scroll without page overflow`,async({page})=>{
  await page.setViewportSize({width:390,height:844}); await page.goto(`/${l}/news/${a.slug}`,{waitUntil:'domcontentloaded'});
  const table=page.locator('article table'); await expect(table).toHaveCount(1); await expect(table.locator('tbody tr')).toHaveCount(key==='A'?6:key==='B'?5:10);
  await expect(table.locator('caption')).toBeVisible();const region=page.locator('article [role="region"]').filter({has:page.locator('table')}); await expect(region).toHaveAttribute('tabindex','0');
  const metrics=await region.evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth,viewport:innerWidth,pageWidth:document.documentElement.scrollWidth}));
  expect(metrics.pageWidth).toBeLessThanOrEqual(metrics.viewport+1);expect(metrics.client).toBeLessThanOrEqual(metrics.viewport);expect(metrics.client).toBeGreaterThan(200);
  if(key==='A')expect(metrics.scroll).toBeGreaterThan(metrics.client);
 });
}

// C5's released copy is unchanged; independently check the same mobile layout boundary.
for(const l of ['ar','en'] as const){
 test(`390px C5/${l}: article and FMC usable without horizontal page overflow`,async({page},testInfo)=>{
  await page.setViewportSize({width:390,height:844}); await page.goto(`/${l}/news/citroen-c5-aircross-advanced-vs-emeraude-egypt`,{waitUntil:'domcontentloaded'});
  const article=page.locator('article'); await expect(article.locator('h1')).toBeVisible(); await expect(article.locator('h2')).toHaveCount(3);
  await expect(article.locator(`a[href="/${l}/find-my-car"]`)).toBeVisible();
  const view=await page.evaluate(()=>({dir:document.documentElement.dir,viewport:innerWidth,width:document.documentElement.scrollWidth}));
  expect(view.dir).toBe(l==='ar'?'rtl':'ltr'); expect(view.viewport).toBe(390); expect(view.width).toBeLessThanOrEqual(view.viewport+1);
  if(process.env.SMOKE_SCREENSHOTS==='1') await testInfo.attach(`news-c5-${l}-390`, {body:await page.screenshot({fullPage:true}),contentType:'image/png'});
 });
}
