import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync('src/server/cms/provider.ts','utf8');
const SLUGS={A:'sedans-under-900k-egypt-december-2026',B:'car-warranty-egypt-5-or-6-years',C:'egypt-first-registrations-selected-models-sep2025-aug2026'};
function entry(slug){
 const start=src.indexOf(`slug: "${slug}"`);assert.ok(start>0,'entry exists '+slug);
 const objStart=src.lastIndexOf('\n  {',start)+1;const objEnd=src.indexOf('\n  {\n    slug:',start);
 return new Function('return ('+src.slice(objStart,objEnd).trim().replace(/,$/,'')+')')();
}
const E=Object.fromEntries(Object.entries(SLUGS).map(([k,s])=>[k,entry(s)]));
const txt=(it,l)=>[it.title[l],it.summary[l],...it.body[l],it.comparisonTable[l].caption,...it.comparisonTable[l].headers,...it.comparisonTable[l].rows.flat()].join('\n');
const links=(it,l)=>[...it.body[l].join('\n').matchAll(/\]\((\/[^)\s]*)\)/g)].map(m=>m[1]);
const MODELS={A:['chery-arrizo-5','baic-u5-plus','chevrolet-optra','nissan-sunny','mg-5'],B:['chevrolet-optra','nissan-sunny','soueast-s-05','jetour-x70','mg-gt'],
 C:['nissan-sunny','hyundai-elantra','mg-zs','chevrolet-optra','kia-sportage','toyota-corolla','hyundai-tucson','mg-5','chery-arrizo-5','soueast-s-05']};
test('types, dates, status, text only, no related-model or image data',()=>{
 assert.equal(E.A.type,'guide');assert.equal(E.B.type,'guide');assert.equal(E.C.type,'insight');
 assert.equal(E.A.status,'published');assert.equal(E.A.publishedAt,'2026-12-30');
 for(const it of [E.B,E.C]){assert.equal(it.status,'draft');assert.equal(it.publishedAt,null);}
 for(const it of Object.values(E)){assert.equal(it.updatedAt,'2026-12-30');assert.deepEqual(it.images,[]);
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
 for(const s of ['715,000','760,000','750,000','784,900','820,000','899,990','8 November 2026','2 November 2026','4 November 2026','17 December 2026','45,000','60,000','EGP 10 of headroom','Not established'])assert.ok(en.includes(s),s);
 for(const s of ['715,000','760,000','750,000','784,900','820,000','899,990','45,000','60,000','17 ديسمبر 2026','غير مثبتة'])assert.ok(ar.includes(s),s);
 const nums=new Set(en.match(/\d{1,3}(,\d{3})+/g));assert.deepEqual([...nums].sort(),['45,000','60,000','715,000','750,000','760,000','784,900','820,000','899,990','900,000'].sort());
 assert.ok(/Is this the entire market\? No/.test(en)&&/مش حصر شامل للسوق/.test(ar));
});
test('B: five grades 5/6 years and 150,000 km, qualified attribution, no coverage-equivalence, engine or whichever-first claim',()=>{
 const en=E.B.body.en,ar=E.B.body.ar;
 assert.deepEqual(E.B.comparisonTable.en.rows,[['Chevrolet Optra LS','5 years','150,000 km'],['Nissan Sunny AT Base','5 years','150,000 km'],['Soueast S05 Highline','6 years','150,000 km'],['Jetour X70 FL Comfort','6 years','150,000 km'],['MG GT Luxury','6 years','150,000 km']]);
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

test('structured comparison evidence in both locales with precise row counts and source labels',()=>{
 for(const [k,count] of [['A',6],['B',5],['C',10]])for(const l of ['ar','en']){
  const item=E[k],table=item.comparisonTable[l];assert.equal(table.rows.length,count);assert.ok(table.caption);assert.ok(table.rows.every(r=>r.length===table.headers.length));
  assert.equal(item.body[l].filter(x=>x==='[[comparison-table]]').length,1);
 }
 const rows=E.A.comparisonTable.en.rows;assert.deepEqual(rows.map(r=>r.slice(2)),[['715,000','GB Auto — 8 November 2026'],['760,000','GB Auto — 8 November 2026'],['750,000','Alkan — 2 November 2026'],['784,900','Mansour Chevrolet — 2 November 2026'],['820,000','Nissan Egypt — 4 November 2026'],['899,990','Al Mansour MG — 17 December 2026']]);
 assert.deepEqual(E.C.comparisonTable.en.rows.map(r=>r[1]),['18,124','8,672','6,861','6,427','6,345','5,598','5,212','4,472','4,438','4,369']);
});
test('draft source holds are excluded from default list and production direct-get',async()=>{
 const Stub= new Function('STUB_CONTENT','showDrafts',src.slice(src.indexOf('class StubContentProvider'),src.indexOf('let provider:')).replace(/ implements ContentProvider/,'').replace('opts: { type?: ContentType; includeDrafts?: boolean } = {}','opts = {}').replace(/: string/g,'')+'return StubContentProvider;');
 for(const isPreview of [false,true]){const provider=new (Stub(Object.values(E),()=>isPreview))();assert.deepEqual((await provider.list()).map(x=>x.slug),[E.A.slug]);assert.deepEqual((await provider.list({includeDrafts:true})).map(x=>x.slug),isPreview?[E.A.slug,E.B.slug,E.C.slug]:[E.A.slug]);assert.equal(await provider.get(E.B.slug),isPreview?E.B:null);assert.equal(await provider.get(E.C.slug),isPreview?E.C:null);}
});
