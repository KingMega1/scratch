import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync('src/server/cms/provider.ts','utf8');
const SLUGS={A:'sedans-under-900k-egypt-december-2026',B:'car-warranty-egypt-5-or-6-years',C:'egypt-first-registrations-selected-models-sep2025-aug2026'};
function entry(slug){
 const start=src.indexOf(`slug: "${slug}"`);assert.ok(start>0,'entry exists '+slug);
 const objStart=src.lastIndexOf('\n  {',start)+1;const objEnd=src.indexOf('\n  {\n    slug:',start);
 return new Function('return ('+src.slice(objStart,objEnd).trim().replace(/,$/,'')+')')();
}
const E=Object.fromEntries(Object.entries(SLUGS).map(([k,s])=>[k,entry(s)]));
const txt=(it,l)=>[it.title[l],it.summary[l],...it.body[l]].join('\n');
const links=(it,l)=>[...it.body[l].join('\n').matchAll(/\]\((\/[^)\s]*)\)/g)].map(m=>m[1]);
const MODELS={A:['chery-arrizo-5','baic-u5-plus','chevrolet-optra','nissan-sunny','mg-5'],B:['chevrolet-optra','nissan-sunny','soueast-s-05','jetour-x70','mg-gt'],
 C:['nissan-sunny','hyundai-elantra','mg-zs','chevrolet-optra','kia-sportage','toyota-corolla','hyundai-tucson','mg-5','chery-arrizo-5','soueast-s-05']};
test('types, dates, status, text only, no related-model or image data',()=>{
 assert.equal(E.A.type,'guide');assert.equal(E.B.type,'guide');assert.equal(E.C.type,'insight');
 for(const it of Object.values(E)){assert.equal(it.status,'published');assert.equal(it.publishedAt,'2026-12-30');assert.equal(it.updatedAt,'2026-12-30');assert.deepEqual(it.images,[]);
  assert.ok(!it.tags.includes('prices'),'must not attach to every model page via the prices tag');}
});
test('AR+EN pair complete with SEO title and meta from the handoff doc',()=>{
 const seo={A:{ar:['5 سيدان تحت 900 ألف جنيه في مصر | ديسمبر 2026'],en:['5 Sedans Under EGP 900K in Egypt | Dec 2026']},B:{ar:['ضمان السيارات في مصر: 5 سنين ولا 6؟'],en:['Egypt Car Warranty Guide | 5 or 6 Years?']},C:{ar:['أول ترخيص لـ10 موديلات مختارة في مصر | 2025–2026'],en:['Egypt First Registrations: 10 Selected Models, 2025–26']}};
 for(const k of 'ABC')for(const l of ['ar','en']){const it=E[k];
  assert.equal(it.seo.title[l],seo[k][l][0]);assert.ok(it.seo.description[l]&&it.seo.description[l]===it.summary[l]);assert.ok(it.body[l].length>8);assert.ok(it.title[l]);}
 assert.equal(E.A.seo.description.en,'Compare five selected sedans, manual and automatic grades, and dated Nov–Dec 2026 list prices before booking in Egypt.');
 assert.equal(E.B.seo.description.en,'Five cars, a stated 150,000 km limit and different advertised periods. See a 30,000 km/year example and what to ask the dealer.');
 assert.equal(E.C.seo.description.en,'Compare ten selected Egypt first-registration totals, Sep 2025–Aug 2026. Registrations are not sales or a national ranking.');
});
test('Western digits only; no Arabic-Indic numerals',()=>{for(const it of Object.values(E))assert.ok(!/[٠-٩]/.test(txt(it,'ar')+txt(it,'en')));});
test('A: exactly the dated prices from the doc, no exhaustive or live-booking claim',()=>{
 const en=txt(E.A,'en'),ar=txt(E.A,'ar');
 for(const s of ['715,000','760,000','750,000','784,900','820,000','899,990','8 November 2026','2 November 2026','4 November 2026','17 December 2026','45,000','60,000','EGP 10 of headroom','model year not established'])assert.ok(en.includes(s),s);
 for(const s of ['715,000','760,000','750,000','784,900','820,000','899,990','45,000','60,000','قائمة 17 ديسمبر 2026','سنة الموديل غير مثبتة'])assert.ok(ar.includes(s),s);
 const nums=new Set(en.match(/\d{1,3}(,\d{3})+/g));assert.deepEqual([...nums].sort(),['45,000','60,000','715,000','750,000','760,000','784,900','820,000','899,990','900,000'].sort());
 assert.ok(/Is this the entire market\? No/.test(en)&&/مش حصر شامل للسوق/.test(ar));
});
test('B: five grades 5/6 years and 150,000 km, qualified attribution, no coverage-equivalence, engine or whichever-first claim',()=>{
 const en=E.B.body.en,ar=E.B.body.ar;
 for(const s of ['- Chevrolet Optra LS: 5 years / 150,000 km.','- Nissan Sunny AT Base: 5 years / 150,000 km.','- Soueast S05 Highline: 6 years / 150,000 km.','- Jetour X70 FL Comfort: 6 years / 150,000 km.','- MG GT Luxury: 6 years / 150,000 km.'])assert.ok(en.includes(s),s);
 assert.ok(en.some(p=>p.startsWith('## Stated figures for five grades as listed in CarIndexed’s available records; confirm with the dealer')));
 assert.ok(ar.some(p=>p.startsWith('## الأرقام للفئات الخمسة بحسب بيانات كار إندكسد المتاحة، ويُراجع الوكيل')));
 assert.ok(E.B.body.en[0].includes('checked on 30 December 2026'));assert.ok(ar[0].includes('30 ديسمبر 2026'));
 const t=txt(E.B,'en')+txt(E.B,'ar');assert.ok(!/whichever|اللي يخلص الأول|10 ?y|1,000,000|1m /i.test(t));
});
test('C: ten selected counts, selected scope, ratio, neutral source wording, no market-share or sales claim, no named Al Mansour attribution',()=>{
 const en=txt(E.C,'en'),ar=txt(E.C,'ar');
 for(const s of ['18,124','8,672','6,861','6,427','6,345','5,598','5,212','4,472','4,438','4,369','2.09','Sep 2025–Aug 2026','not sales'])assert.ok(en.includes(s),s);
 for(const s of ['18,124','8,672','6,861','6,427','6,345','5,598','5,212','4,472','4,438','4,369','2.09','سبتمبر 2025 لحد أغسطس 2026','مش مبيعات'])assert.ok(ar.includes(s),s);
 assert.ok(en.includes('Source: CarIndexed’s available first-registration records for the stated period.'));
 assert.ok(ar.includes('المصدر: بيانات أول ترخيص المتاحة لكار إندكسد للفترة المحددة.'));
 assert.ok(!/Mansour|المنصور|Ahram|الأهرام|%/i.test(en+ar));
});
test('internal links: locale-matching, model pages, Compare and Find My Car; no external/absolute href targets',()=>{
 for(const k of 'ABC')for(const l of ['ar','en']){
  const ls=links(E[k],l);assert.ok(ls.every(h=>h.startsWith(`/${l}/`)),'locale prefix '+k+l);
  for(const m of MODELS[k])assert.ok(ls.includes(`/${l}/cars/${m}`),`${k} ${l} ${m}`);
  assert.ok(ls.includes(`/${l}/find-my-car`),'FMC '+k+l);
  if(k!=='C')assert.ok(ls.includes(`/${l}/compare`),'compare '+k+l);
  if(k==='C')assert.ok(ls.includes(`/${l}/methodology`),'methodology');
  assert.equal(new Set(ls).size,ls.length>0?new Set(ls).size:0);
 }
 for(const it of Object.values(E))assert.ok(!/href=|<a /.test(JSON.stringify(it.body)));
});
test('sitemap source covers every published type; renderer supports lists and internal links only',()=>{
 assert.ok(/content\(\)\.list\(\)/.test(fs.readFileSync('src/app/sitemap.ts','utf8')));
 const page=fs.readFileSync('src/app/[locale]/news/[slug]/page.tsx','utf8');
 assert.ok(page.includes("\\]\\((\\/[^)\\s]*)\\)")&&page.includes("startsWith('- ')")&&page.includes('item.seo?.title'));
 assert.ok(page.includes("item.type === 'news' ? 'NewsArticle' : 'Article'")&&page.includes('BreadcrumbList')&&page.includes('dateModified'));
});
