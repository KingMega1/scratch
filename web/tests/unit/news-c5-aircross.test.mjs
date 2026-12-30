import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync('src/server/cms/provider.ts','utf8');
const start=src.indexOf("slug: 'citroen-c5-aircross-advanced-vs-emeraude-egypt'");
assert.ok(start>0,'entry exists');
const objStart=src.lastIndexOf('\n  {',start)+1;
const objEnd=src.indexOf("\n  {\n    slug:",start);
const item=new Function('return ('+src.slice(objStart,objEnd).trim().replace(/,$/,'')+')')();
const all=l=>[item.title[l],item.summary[l],...item.body[l],...item.images.map(i=>i.alt[l])].join('\n');
test('published news item dated 2026-12-29 with both languages',()=>{
 assert.equal(item.type,'news');assert.equal(item.status,'published');assert.equal(item.publishedAt,'2026-12-29');
 for(const l of ['ar','en']){assert.ok(item.title[l]&&item.summary[l]&&item.body[l].length>5);}
});
test('replaced price sentence present in both languages, old blanket wording absent',()=>{
 assert.ok(item.body.en.join(' ').includes("This article does not quote prices; ÉMERAUDE's current price is not yet confirmed."));
 assert.ok(item.body.ar.join(' ').includes('المقال ده مش بيذكر أسعار، وسعر ÉMERAUDE الحالي لسه ما اتأكدش منه.'));
 assert.ok(!/are not published|being confirmed|ومش منشورة|بتتأكد|بيتأكد/.test(all('en')+all('ar')));
 for(const l of ['ar','en']) assert.equal(item.body[l].filter(p=>/ÉMERAUDE/.test(p)&&/(quote prices|بيذكر أسعار)/.test(p)).length,1,'exactly one price disclaimer per language');
});
test('no price numerals, currency or offer keywords in text, metadata fields or alt',()=>{
 for(const l of ['ar','en']){const t=all(l);
  assert.ok(!/\d{1,3}(,\d{3})+|\d{4,}/.test(t.replace(/2026/g,'')),'no big numbers '+l);
  assert.ok(!/\bEGP\b|\bL\.?E\.?\s?\d|جنيه|ج\.م|\boffers?\b|خصم/.test(t),'no currency '+l);
 }
 assert.ok(!/[٠-٩]/.test(all('ar')),'Western numerals only');
});
test('brochure claims pp15-16 present in both languages',()=>{
 const en=item.body.en.join(' ');
 for(const s of ['Lane change assist','lane positioning assist','extended blind spot detection','rear cross traffic alert','curve speed adaptation','anticipated speed adaptation for the road ahead','6 airbags','adaptive cruise control','Active Safety Brake','Active Lane Keeping Assist','panoramic roof','power tailgate with hands-free access','heated steering wheel','heated front seats','ÉMERAUDE has all six, and so does ULTIMATE','pages 15 and 16','Egypt distributor brochure','Editorial judgment'])assert.ok(en.toLowerCase().includes(s.toLowerCase()),s);
 const ar=item.body.ar.join(' ');
 for(const s of ['مساعد تغيير المسار','مساعد التمركز في الحارة','كشف النقطة العمياء الموسّع','تنبيه المرور الخلفي','ضبط السرعة في المنحنيات','ضبط ذكي للسرعة حسب الطريق قدامك','6 إيرباج','Active Safety Brake','Active Lane Keeping Assist','السقف البانوراما','تدفئة المقود','تدفئة الكراسي الأمامية','كلها موجودة في ÉMERAUDE، وكمان في ULTIMATE','صفحتي 15 و16','كتالوج الموزع في مصر','مثبت السرعة التكيّفي','رأي تحريري','Hands-free Access','كار إندكسد'])assert.ok(ar.includes(s),s);
});
test('text only: no image (old-generation photo removed), no unsupported claims or wording',()=>{
 assert.deepEqual(item.images,[]);
 const t=all('en')+all('ar');
 assert.ok(!/Kasrawy|كسراوي|foot|بالقدم|بتتفتح|مثبت سرعة تفاعلي|hands-free tailgate/i.test(t));
 assert.ok(!/illustrative|توضيحية/.test(t),'no image caption left');
});
test('no model deep link in body (page for new-generation C5 does not exist)',()=>{
 assert.ok(!/\/cars\/|https?:\/\//.test(item.body.ar.join(' ')+item.body.en.join(' ')));
});
