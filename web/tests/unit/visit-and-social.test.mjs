import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const strip = new Function(`return ${read('src/lib/analytics/visit-url.ts').match(/export function stripVisitUrl[\s\S]*?\n}/)[0].replace('export ', '').replace(/: string/g, '')}`)();

test('visit counting drops the query string and fragment', () => {
  assert.equal(strip('https://carindexed.com/ar/search?q=01012345678'), 'https://carindexed.com/ar/search');
  assert.equal(strip('https://carindexed.com/en/cars/mg/5#a@b.com'), 'https://carindexed.com/en/cars/mg/5');
});

test('visit counting is wired through the redaction and disclosed in both languages', () => {
  assert.match(read('src/components/VisitCounter.tsx'), /beforeSend=\{e => \(\{ \.\.\.e, url: stripVisitUrl\(e\.url\) \}\)\}/);
  assert.equal((read('src/lib/i18n/dictionaries.ts').match(/visitCopy:/g) || []).length, 2);
});

test('locale routing leaves the platform /_vercel/ paths alone', () => {
  const mw = read('src/middleware.ts');
  const matcher = new RegExp(`^${mw.match(/matcher: \['([^']+)'\]/)[1].replace(/\\\\/g, '\\')}$`);
  assert.equal(matcher.test('/_vercel/insights/script.js'), false);
  assert.equal(matcher.test('/_vercel/insights/view'), false);
  assert.equal(matcher.test('/cars'), true);
});

test('social links are https, unique and on the expected hosts', () => {
  const hrefs = [...read('src/lib/social.ts').matchAll(/href: '([^']+)'/g)].map(m => m[1]);
  assert.equal(hrefs.length, 6);
  assert.deepEqual(hrefs.map(h => new URL(h).hostname).sort(), ['www.facebook.com', 'www.instagram.com', 'www.threads.com', 'www.tiktok.com', 'www.youtube.com', 'x.com']);
  assert.ok(hrefs.every(h => h.startsWith('https://')));
});
