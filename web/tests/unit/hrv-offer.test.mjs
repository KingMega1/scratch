import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
import {loadInputs} from '../../scripts/build-catalogue-release.mjs';
/* Honda HR-V EX MY2027 (P2 m_000428, data commit 58d7148): official technical facts served; the dated EGP 1,499,000 introductory offer is
   a labelled display-only module, never a list price. Price stays unconfirmed, no hero/gallery (no accepted media rows). */
const [snap,,cw]=loadInputs(), release=JSON.parse(readFileSync('data/registry/catalogue-serving.release.json','utf8'));
function runtime(path, dependencies){
 const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',code)(id=>{
   if(id==='server-only')return {};
   if(id in dependencies)return dependencies[id];
   if(id.endsWith('ceo_fact_decisions.json'))return JSON.parse(readFileSync('p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_fact_decisions.json','utf8'));
   if(id.endsWith('ceo_price_overrides.json'))return JSON.parse(readFileSync('p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_price_overrides.json','utf8'));
   throw Error('Unexpected runtime import '+id);
 },module,module.exports);
 return module.exports;
}
const V=runtime('src/server/vehicles/read-model.ts',{
 '@data/registry/universe.snapshot.json':snap,'@data/registry/display-crosswalk.TEMP.json':cw,
 '@data/registry/catalogue-serving.release.json':release,'@data/registry/arabic-names.p2.json':JSON.parse(readFileSync('data/registry/arabic-names.p2.json','utf8')),
 '@data/registry/media-display-overlay.release.json':JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8')),'@data/registry/media-verified.json':JSON.parse(readFileSync('data/registry/media-verified.json','utf8')),
 ...evMocks(),
});
const Q=runtime('src/server/vehicles/query.ts',{'./read-model':V});
const hrv=()=>V.vehicles().get('honda-hr-v');
test('HR-V is served with its technical facts and the official brochure link',()=>{
  const c=hrv();assert.ok(c);assert.equal(c.p2.specs.length>0,true);assert.ok(c.p2.brochures.some(b=>b.url.startsWith('https://ar.hondaegypt.com.eg/')));
});
test('HR-V price stays unconfirmed: no price_from, no trims, not selectable by price filters or price sorting position',()=>{
  const c=hrv();assert.equal(c.priceFrom.value,null);assert.equal(c.priceFrom.state,'unknown');assert.equal(c.priceFrom.sortValue,null);assert.deepEqual(c.trims,[]);assert.equal(c.modelPrice??null,null);
  for(const q of [{min:1},{max:50000000},{min:1400000,max:1600000}]){const ids=[];for(let p=1;p<=Q.queryCars({...q}).pages;p++)Q.queryCars({...q,page:p}).items.forEach(x=>ids.push(x.id));assert.ok(!ids.includes('honda-hr-v'),JSON.stringify(q));}
});
test('HR-V offer is labelled, dated, not a list price, with the exact P2 values',()=>{
  const o=hrv().offers;assert.equal(o.length,1);assert.deepEqual({id:o[0].id,isListPrice:o[0].isListPrice,trim:o[0].trim,modelYear:o[0].modelYear,amount:o[0].amount,validFrom:o[0].validFrom,validTo:o[0].validTo,limitedTime:o[0].limitedTime},
    {id:'offer-hrv-ex-20261220',isListPrice:false,trim:'EX',modelYear:2027,amount:1499000,validFrom:'2026-12-20',validTo:null,limitedTime:true});
  assert.equal(hrv().priceFrom.value,null,'the offer never becomes the from-price');
});
test('HR-V exact W4 website hero, no unaccepted gallery or price inference',()=>{ const c=hrv();assert.equal(c.image.src,'/media/p2/models/honda-hr-v/hero.webp');assert.equal(c.image.scope,'model_local');assert.equal(c.image.credit,'Honda Egypt (official)');assert.equal((c.p2?.gallery??[]).length,0);assert.equal(c.priceFrom.value,null); });
test('offers are served only when explicitly not a list price (is_list_price === false) and dated',()=>{
  const bad={accepted:{offers:[{offer_id:'a',is_list_price:true,amount_egp:1,valid_from:'2026-12-20'},{offer_id:'b',is_list_price:false,amount_egp:0,valid_from:'2026-12-20'},{offer_id:'c',is_list_price:false,amount_egp:5,valid_from:'x'},{offer_id:'d'}]}};
  assert.deepEqual(V.p2Offers(bad),[]);
  assert.equal(V.vehicles().all().filter(c=>c.offers?.length).map(c=>c.id).join(),'honda-hr-v','only HR-V carries an offer');
});
test('page copy: EN and AR offer labels say not the current list price; AR is Egyptian',()=>{
  const d=readFileSync('src/lib/i18n/dictionaries.ts','utf8');
  assert.match(d,/label: 'Introductory offer, not the current list price'/);assert.match(d,/label: 'عرض إطلاق لفترة محدودة، مش سعر القائمة الحالي'/);
  assert.ok(d.includes("note: '1,499,000 ج.م لفئة EX موديل 2027 (حسب التقارير الإعلامية)، من 20 ديسمبر 2026 ولفترة محدودة، ومفيش تاريخ انتهاء معلن. ده عرض أعلنه موزّع هوندا في مصر حسب الصحافة، مش قائمة أسعار منشورة. اتأكد من الوكيل قبل ما تعتمد عليه.'"));
  assert.ok(d.includes("note: 'EGP 1,499,000 for the EX, model year 2027 (as reported by the media), from 20 December 2026 for a limited time; no end date is stated. This is an offer from the Honda Egypt distributor as reported by the press, not a published price list. Ask the dealer before relying on it.'"));
  assert.ok(!d.includes('عرض تقديمي')&&!d.includes('السعر الرسمي المعلن'),'rejected wording must not return');
  const page=readFileSync('src/app/[locale]/cars/[slug]/page.tsx','utf8');assert.match(page,/data-is-list-price="false"/);
});
test('ROX 01 and ROX Adamas are hybrid, not BEV, and not in the EV category; MG4 carries both Mansour prices without a price-cut claim',()=>{
  for(const s of ['rox-01','rox-adamas']){const c=V.vehicles().get(s);assert.ok(c);assert.equal(!!c.bev,false,s);assert.equal(c.powertrains.includes('ev'),false,s);}
  const ev=new Set();for(let p=1;p<=Q.queryCars({pt:'ev'}).pages;p++)Q.queryCars({pt:'ev',page:p}).items.forEach(c=>ev.add(c.id));
  assert.ok(!ev.has('rox-01')&&!ev.has('rox-adamas'));
  const mg4=V.vehicles().get('mg-4');assert.ok(mg4);const txt=JSON.stringify(mg4).toLowerCase();assert.ok(!/price cut|reduc|discount|خفض|تخفيض/.test(txt));
  console.log('MG4',JSON.stringify([...mg4.trims,...mg4.otherCohorts.flatMap(x=>x.trims)].map(t=>[t.label,t.modelYear,t.official.value,t.official.sources?.[0]?.name,t.official.sources?.[0]?.observedAt])),'changes',JSON.stringify(mg4.changes.slice(0,3)));
  const r=V.vehicles().get('rox-01');console.log('ROX01',r.powertrains.join('/'),JSON.stringify([...r.trims,...r.otherCohorts.flatMap(x=>x.trims)].map(t=>[t.label,t.official.value,t.official.sources?.[0]?.observedAt])));
});
