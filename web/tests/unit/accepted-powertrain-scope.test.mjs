import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
import {loadInputs} from '../../scripts/build-catalogue-release.mjs';
// Accepted scoped powertrain (accepted.powertrains + powertrains_correction): applied ONLY to the exact allowlisted model
// m_000261 (toyota/corolla -> Petrol). The other models that carry the same pair are findings and stay unchanged.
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
const rows=[...release.entries,...(release.market_additions??[])];
const withPair=rows.filter(e=>V.scopedPowertrains(e,null));

test('allowlist is exactly m_000261 and m_000019, and the rule needs accepted.powertrains AND powertrains_correction',()=>{
 assert.deepEqual([...V.ACCEPTED_PT_ALLOWLIST],['m_000261','m_000019']);
 assert.equal(V.scopedPowertrains({p2_model_id:'m_000261',accepted:{powertrains:['petrol']}}),null,'no correction record: no change');
 assert.equal(V.scopedPowertrains({p2_model_id:'m_000261',accepted:{powertrains_correction:{to:['petrol']}}}),null,'no accepted list: no change');
 assert.equal(V.scopedPowertrains({p2_model_id:'m_000999',accepted:{powertrains:['petrol'],powertrains_correction:{to:['petrol']}}}),null,'not allowlisted: no change');
 assert.deepEqual(V.scopedPowertrains({p2_model_id:'m_000261',accepted:{powertrains:['petrol'],powertrains_correction:{to:['petrol']}}}),['petrol']);
 assert.equal(V.scopedPowertrains({p2_model_id:'m_000261',accepted:{powertrains:['petrol','steam'],powertrains_correction:{to:['petrol']}}}),null,'unknown value: untouched');
});
test('toyota/corolla (m_000261) shows Petrol only; its trims and price are unchanged',()=>{
 const e=release.entries.find(x=>x.p2_model_id==='m_000261'), car=V.vehicles().get('toyota-corolla');
 assert.equal(e.p1_id,'toyota/corolla');
 assert.deepEqual(e.powertrains,['hybrid','petrol'],'entry-level (rc1) value is not edited');
 assert.deepEqual(e.accepted.powertrains,['petrol']);assert.deepEqual(e.accepted.powertrains_correction.split_children,['toyota/corolla-hybrid']);
 assert.deepEqual(car.powertrains,['petrol']);
 const served=[...car.trims,...car.otherCohorts.flatMap(c=>c.trims)].map(t=>t.official.value).sort((a,b)=>a-b);
 assert.deepEqual(served,e.accepted.price.trims.map(t=>t.price_egp).sort((a,b)=>a-b));
 assert.equal(car.priceFrom.value,e.accepted.price.price_from);
});
test('the legitimate separate hybrid (m_000413, toyota/corolla-hybrid) still exists and is Hybrid',()=>{
 const a=(release.market_additions??[]).find(x=>x.p2_model_id==='m_000413'), car=V.vehicles().get('toyota-corolla-hybrid');
 assert.equal(a.identity,'toyota/corolla-hybrid');assert.ok(car);assert.deepEqual(car.powertrains,['hybrid']);
});
test('browse fuel filters: petrol includes corolla; hybrid includes corolla-hybrid and no longer corolla',()=>{
 const ids=pt=>{const out=[];for(let page=1;page<=40;page++){const r=Q.queryCars({pt,page});out.push(...r.items.map(c=>c.id));if(page>=r.pages)break;}return out;};
 const petrol=ids('petrol'),hybrid=ids('hybrid');
 assert.ok(petrol.includes('toyota-corolla'));assert.ok(!petrol.includes('toyota-corolla-hybrid'));
 assert.ok(hybrid.includes('toyota-corolla-hybrid'));assert.ok(!hybrid.includes('toyota-corolla'));
});
test('FINDINGS: every other model carrying the pair would change if the rule were applied, and is NOT applied (any serving release)',()=>{
 let others=0;
 for(const e of withPair){
  const car=V.vehicles().get(e.site_slug);
  if(['m_000261','m_000019'].includes(e.p2_model_id)){assert.deepEqual(car.powertrains,V.scopedPowertrains(e,null));continue;}
  assert.equal(V.scopedPowertrains(e),null,e.site_slug+' is not allowlisted'); // default allowlist: no change
  others++;
 }
 assert.ok(others>=1);
});
