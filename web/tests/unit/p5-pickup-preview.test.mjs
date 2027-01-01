import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
const J = p => JSON.parse(readFileSync(p,'utf8'));
const dataPath = 'data/registry/catalogue-serving.release.json';
const exact = '4098f67c0d5041bb9e28cc37e4b4ae8947a621aba0e744f763e9c55881121b14';
const d = J(dataPath), EV = evMocks();
const runtime = (file,deps={}) => {
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',code)(id=>{
  if (id==='server-only')return {};
  if (id in deps)return deps[id];
  if(id in EV)return EV[id];
  if(id.startsWith('@data/'))return J(id.slice(1));
  if(id.startsWith('../../../p1-accepted/'))return J(id.slice(9));
  throw Error('Unexpected import '+id);
 },mod,mod.exports);
 return mod.exports;
};
const V=runtime('src/server/vehicles/read-model.ts');
const Q=runtime('src/server/vehicles/query.ts',{'./read-model':V});
const EXPECTED={'rely-r8':'petrol','byd-shark-6-dmo':'phev','chevrolet-s10-max':'diesel','jac-t6':'diesel','riddara-rd6':'ev'};
const sorted=x=>[...x].sort();
test('exact accepted P2 bytes + same revision and no duplicate IDs',()=>{
 assert.equal(createHash('sha256').update(readFileSync(dataPath)).digest('hex'),exact);
 assert.equal(d.revision,'1646947f7e4c'); const r=[...d.entries,...d.market_additions]; assert.equal(new Set(r.map(x=>x.site_slug)).size,r.length);
});
test('Browse All and pickup exact count/pagination, price unknown; no other car drops',()=>{
 const all=V.vehicles().all(); assert.equal(Q.queryCars({}).total,all.length); assert.equal(new Set(all.map(c=>c.id)).size,all.length);
 assert.equal(Q.parseCarQuery({body:'pickup'}).body,'pickup');
 assert.equal(Q.parseCarQuery({body:'invalid'}).body,undefined);
 const pick=Q.queryCars({body:'pickup'});assert.equal(pick.total,5);assert.equal(pick.pages,1);assert.deepEqual(sorted(pick.items.map(c=>c.id)),sorted(Object.keys(EXPECTED)));
 for(const c of pick.items){assert.deepEqual(c.powertrains,[EXPECTED[c.id]]);assert.equal(c.priceFrom.sortValue,null);assert.equal(c.priceFrom.value,null);assert.equal(c.priceFrom.state,'unknown');assert.deepEqual(c.trims,[]);}
 assert.equal(Q.queryCars({body:'pickup',min:0,max:100000000}).total,0);
 assert.ok(Q.queryCars({body:'suv'}).items.every(c=>c.body!=='pickup'));
 assert.deepEqual(Q.queryCars({body:'pickup',pt:'ev'}).items.map(c=>c.id),['riddara-rd6']);
 assert.deepEqual(Q.queryCars({body:'pickup',pt:'phev'}).items.map(c=>c.id),['byd-shark-6-dmo']);
 assert.equal(Q.queryCars({body:'pickup',pt:'diesel'}).total,2);assert.equal(Q.queryCars({body:'pickup',pt:'petrol'}).total,1);
});
test('price references explicitly separate unknown pickup current price and Austral unchanged price cohort',()=>{
 const r=V.vehicles().get('riddara-rd6'), s=V.vehicles().get('chevrolet-s10-max'), j=V.vehicles().get('jac-t6'), a=V.vehicles().get('renault-austral');
 assert.deepEqual(r.historicalPriceReference.grades.map(g=>g.priceEgp),[1990000,2350000]); assert.equal(r.historicalPriceReference.date,'2026-09-24');
 assert.deepEqual(s.historicalPriceReference.grades.map(g=>g.priceEgp),[3900000,4400000,5400000]);assert.equal(s.historicalPriceReference.disagreement,true);
 assert.equal(j.historicalPriceReference.startingOnly,true);assert.equal(j.historicalPriceReference.date,'2026-06-19');
 assert.equal(a.datedDistributorPrice.month,'2026-11');assert.equal(a.datedDistributorPrice.grades.length,5);assert.equal(a.priceFrom.value,1550000);assert.equal(a.datedDistributorPrice.sourceUrl,undefined);
 const b=V.vehicles().get('byd-shark-6-dmo');assert.ok(b.p2.specs.find(f=>f.key==='bed_volume_l'));assert.ok(b.p2.specs.every(f=>f.facts.every(z=>!z.sourceUrl||!z.sourceUrl.includes('drive.google.com'))));
});
test('separate Sport published ref MY27 only, old cohorts unchanged, plain Outlander unknown, C4 official',()=>{
 const x=V.vehicles().get('mitsubishi-outlander-sport'),o=V.vehicles().get('mitsubishi-outlander'),c=V.vehicles().get('citroen-c4');
 assert.equal(x.priceFrom.value,1375000);assert.equal(x.priceFrom.isOfficial,false);assert.equal(x.priceFrom.publishedReference,true);assert.equal(x.priceFrom.modelYear,2027);
 assert.deepEqual(x.trims.map(t=>t.official.value),[1375000,1425000,1550000]);assert.ok(x.trims.every(t=>t.official.publishedReference&&!t.official.isOfficial));
 assert.equal(x.otherCohorts.length,1);assert.equal(x.otherCohorts[0].modelYear,2026);assert.deepEqual(x.otherCohorts[0].trims.map(t=>t.official.value),[1275000,1375000,1475000]);assert.ok(x.otherCohorts[0].trims.every(t=>!t.official.publishedReference));
 assert.equal(o.priceFrom.value,null);assert.deepEqual(o.trims,[]);assert.equal(c.priceFrom.value,1540000);assert.equal(c.priceFrom.isOfficial,true);
 assert.equal(o.registrations.inWindow,532);assert.equal(x.registrations,null);
});
test('verified powertrain source bound and only exact new or changed model rows',()=>{
 const index=J('data/registry/verified-powertrains.json');assert.equal(index.source.serving_sha256,exact);
 const old=J('tests/fixtures/p2-pinned/7a9eb01/verified-powertrains.json');
 assert.deepEqual(sorted(Object.keys(index.models).filter(k=>!old.models[k])),sorted(['riddara/rd6','jac/t6','chevrolet/s10-max','byd/shark-6-dmo','cadillac/escalade-iql','hyundai/i30-station-wagon','soueast/s-06-dm']));
 assert.deepEqual(sorted(Object.keys(old.models).filter(k=>JSON.stringify(old.models[k])!==JSON.stringify(index.models[k]))),sorted(['mitsubishi/outlander-sport','rely/r8','hyundai/i30','soueast/s-06','toyota/corolla','bmw/x1','bmw/x2','mini/countryman']));
});

test('W3 reviewed exact split children and Optra reported list: no cross-binding, price or fuel leakage',()=>{
 const p=V.vehicles().get('soueast-s06'),d=V.vehicles().get('soueast-s-06-dm'),i=V.vehicles().get('hyundai-i30'),w=V.vehicles().get('hyundai-i30-station-wagon'),q=V.vehicles().get('cadillac-escalade-iql'),o=V.vehicles().get('chevrolet-optra');
 assert.deepEqual(p.powertrains,['petrol']);assert.deepEqual(p.trims.map(t=>t.official.value),[1370000,1390000,1510000]);assert.deepEqual(p.specs.horsepower.values.map(v=>v.value),['156','197']);assert.doesNotMatch(JSON.stringify(p.specs),/355/);
 assert.deepEqual(d.powertrains,['phev']);assert.equal(d.priceFrom.value,1689000);assert.equal(d.p2.specs.find(s=>s.key==='range_cycle').facts[0].value,'NEDC');assert.equal(d.p2.specs.find(s=>s.key==='ev_range_km').facts[0].value,'114');assert.ok(!d.bev);
 assert.equal(i.trims.length,6);assert.ok(i.trims.every(t=>!t.label.startsWith('Wagon')));assert.equal(i.image.variantNote.en,'Hatchback pictured; Fastback and other versions differ.');
 assert.equal(w.body,'wagon');assert.deepEqual(w.trims.map(t=>t.official.value),[1200000,1400000]);assert.deepEqual(w.powertrains,[]);assert.equal(w.image,null);assert.equal(w.registrations,null);
 assert.deepEqual(Q.queryCars({body:'wagon'}).items.map(c=>c.id),['hyundai-i30-station-wagon']);
 assert.deepEqual(q.powertrains,['ev']);assert.ok(q.bev?.modelLevel);assert.equal(q.priceFrom.value,null);assert.equal(q.registrations,null);assert.deepEqual(q.trims,[]);assert.equal(q.image,null);
 assert.equal(o.priceFrom.value,804900);assert.equal(o.priceFrom.publishedReference,true);assert.equal(o.priceFrom.sourceReportDate,'2026-11-09');assert.deepEqual(o.trims.map(t=>t.official.value),[804900,829900]);assert.ok(o.trims.every(t=>!t.official.isOfficial&&t.official.sourceReportDate==='2026-11-09'&&t.official.sources.every(s=>s.effectiveDate===null&&s.observedAt==='2026-12-30')));
 assert.equal(V.vehicles().get('cadillac-escalade').priceFrom.value,null);
 for(const c of [d,w,q])assert.equal(c.p1Id??null,null);
});
