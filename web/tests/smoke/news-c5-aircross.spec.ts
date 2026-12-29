import { test, expect } from './fixtures';

const SLUG = 'citroen-c5-aircross-advanced-vs-emeraude-egypt';
const PRICE_SENTENCE = { en: "This article does not quote prices; ÉMERAUDE's current price is not yet confirmed.", ar: 'المقال ده مش بيذكر أسعار، وسعر ÉMERAUDE الحالي لسه ما اتأكدش منه.' } as const;
const CLAIMS = {
  en: ['Lane change assist', 'extended blind spot detection', 'rear cross traffic alert', 'curve speed adaptation', 'anticipated speed adaptation for the road ahead', '6 airbags', 'Active Safety Brake', 'Active Lane Keeping Assist', 'panoramic roof', 'power tailgate with hands-free access', 'Editorial judgment', 'heated steering wheel', 'heated front seats', 'pages 15 and 16'],
  ar: ['مساعد تغيير المسار', 'كشف النقطة العمياء الموسّع', 'تنبيه المرور الخلفي', 'ضبط السرعة في المنحنيات', '6 إيرباج', 'السقف البانوراما', 'تدفئة المقود', 'تدفئة الكراسي الأمامية', 'صفحتي 15 و16', 'كتالوج الموزع في مصر', 'مثبت السرعة التكيّفي', 'رأي تحريري'],
} as const;

for (const l of ['en', 'ar'] as const) {
  test.describe(`C5 AIRCROSS article /${l}`, () => {
    test('200, canonical, hreflang, noindex off production, price sentence and claims', async ({ request }) => {
      const res = await request.get(`/${l}/news/${SLUG}`);
      expect(res.status()).toBe(200);
      const html = await res.text();
      expect(html).toContain(`<html lang="${l}"`);
      expect(html).toMatch(new RegExp(`<link rel="canonical" href="[^"]*/${l}/news/${SLUG}"`));
      for (const a of ['ar', 'en', 'x-default']) expect(html).toMatch(new RegExp(`<link rel="alternate" hrefLang="${a}" href="[^"]*/${a === 'x-default' ? 'ar' : a}/news/${SLUG}"`, 'i'));
      expect(html).toMatch(/<meta name="robots" content="noindex/); // non-production build
      const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
      expect(text).toContain(PRICE_SENTENCE[l]);
      expect(text.split(PRICE_SENTENCE[l]).length - 1).toBe(1); // exactly one disclaimer
      expect(text).not.toMatch(/Kasrawy|كسراوي|foot|بالقدم/i);
      for (const c of CLAIMS[l]) expect(text, c).toContain(c);
      expect(text).not.toMatch(/EGP|جنيه|\d{1,3},\d{3}/);
      if (l === 'ar') expect(text).not.toMatch(/[٠-٩]/);
    });
    test('JSON-LD NewsArticle parses and has no price/offers', async ({ request }) => {
      const html = await (await request.get(`/${l}/news/${SLUG}`)).text();
      const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(m).not.toBeNull();
      const ld = JSON.parse(m![1]);
      expect(ld['@type']).toBe('NewsArticle');
      expect(ld.inLanguage).toBe(l);
      expect(ld.datePublished).toBe('2026-12-29');
      expect(ld.publisher.name).toBe('CarIndexed');
      expect((ld.image ?? []).length).toBe(0); // text only
      expect(ld.mainEntityOfPage).toContain(`/${l}/news/${SLUG}`);
      const s = JSON.stringify(ld);
      expect(s).not.toMatch(/"(offers?|price|priceCurrency|priceSpecification)"/i);
      expect(s).not.toMatch(/EGP|جنيه|\d{1,3},\d{3}/);
    });
    test('text only (no image); internal links resolve', async ({ request }) => {
      const html = await (await request.get(`/${l}/news/${SLUG}`)).text();
      expect(html).not.toMatch(/<img[^>]*citroen-c5-aircross/);
      const links = [...new Set([...html.matchAll(/<a [^>]*href="(\/[^"#?]*)"/g)].map(x => x[1]))].filter(h => h.startsWith(`/${l}`));
      expect(links.length).toBeGreaterThan(2);
      for (const h of links) expect((await request.get(h)).status(), h).toBe(200);
      expect(html).not.toMatch(/href="\/(ar|en)\/cars\/citroen/);
    });
  });
}

test('listed in news index and sitemap (both locales)', async ({ request }) => {
  for (const l of ['ar', 'en']) expect(await (await request.get(`/${l}/news`)).text()).toContain(`/${l}/news/${SLUG}`);
  const sm = await (await request.get('/sitemap.xml')).text();
  for (const l of ['ar', 'en']) expect(sm).toContain(`/${l}/news/${SLUG}`);
});
