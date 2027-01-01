import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
import {loadInputs} from '../../scripts/build-catalogue-release.mjs';
/* CEO decision 29 Dec 2026: 7 global-only EVs are research-only for Egypt; 7 are CEO-confirmed market presence.
   Explicit named lists (lib/vehicles/egypt-presence.ts). Data/evidence records are never touched. */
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
const EVM=evMocks(), P=EVM['@/lib/vehicles/egypt-presence'];
const V=runtime('src/server/vehicles/read-model.ts',{
 '@data/registry/universe.snapshot.json':snap,'@data/registry/display-crosswalk.TEMP.json':cw,
 '@data/registry/catalogue-serving.release.json':release,'@data/registry/arabic-names.p2.json':JSON.parse(readFileSync('data/registry/arabic-names.p2.json','utf8')),
 '@data/registry/media-display-overlay.release.json':JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8')),'@data/registry/media-verified.json':JSON.parse(readFileSync('data/registry/media-verified.json','utf8')),
 ...EVM,
});
const Q=runtime('src/server/vehicles/query.ts',{'./read-model':V});
const RESEARCH=['bmw-i3-sedan','bmw-i5','bmw-ix3-neue-klasse','byd-seal','fiat-e-ulysse','gmc-hummer-ev','nissan-n7'];
const CONFIRMED=['cadillac-lyriq','cadillac-optiq','genesis-electrified-g80','lotus-emeya','porsche-taycan','rolls-royce-spectre','zeekr-007'];
const evAll=()=>{const out=[];for(let page=1;page<=20;page++){const r=Q.queryCars({pt:'ev',page});out.push(...r.items);if(page>=r.pages)break;}return out;};

test('the two lists are exactly the named 7 + 7, disjoint, each with a reason', () => {
  assert.deepEqual(P.EGYPT_RESEARCH_ONLY.map(r=>r.slug).sort(),[...RESEARCH].sort());
  assert.deepEqual(P.EGYPT_CEO_CONFIRMED.map(r=>r.slug).sort(),[...CONFIRMED].sort());
  assert.equal(new Set([...RESEARCH,...CONFIRMED]).size,14);
  for(const r of P.EGYPT_RESEARCH_ONLY)assert.equal(r.reason,'research-only: Egypt presence not confirmed');
  for(const r of P.EGYPT_CEO_CONFIRMED){assert.match(r.reason,/CEO-confirmed Egypt market presence/);assert.match(r.reason,/not official importer availability, price or specs/);}
});
test('research-only 7: gone from Browse, EV category, catalogue, direct lookup (detail, compare, API) and the sitemap source', () => {
  const all=new Set(V.vehicles().all().map(c=>c.id)), pages=new Set();
  for(let p=1;p<=Q.queryCars({}).pages;p++)Q.queryCars({page:p}).items.forEach(c=>pages.add(c.id));
  const ev=new Set(evAll().map(c=>c.id));
  for(const s of RESEARCH){assert.equal(V.vehicles().get(s),null,s);assert.ok(!all.has(s),s);assert.ok(!pages.has(s),s);assert.ok(!ev.has(s),s);}
  assert.equal(V.vehicles().all().length,283+(release.market_additions??[]).length-7);
});
test('research records are untouched: all 14 stay in the P2 serving release and the verified-powertrain index', () => {
  const rows=[...release.entries,...(release.market_additions??[])].map(e=>e.site_slug), pt=JSON.parse(readFileSync('data/registry/verified-powertrains.json','utf8')).models;
  for(const s of [...RESEARCH,...CONFIRMED]){assert.ok(rows.includes(s),s);assert.ok(Object.keys(pt).includes(P.EGYPT_RESEARCH_ONLY.concat(P.EGYPT_CEO_CONFIRMED).find(r=>r.slug===s).p1Id),s);}
  assert.ok(V.servingRows.some(r=>r.site_slug==='byd-seal'),'serving rows keep the research record');
});
test('CEO-confirmed 7: marketPresence set, gettable, no invented price; in the EV category only when the verified-BEV rule passes', () => {
  const ev=new Map(evAll().map(c=>[c.id,c]));
  const inEv=[];
  for(const s of CONFIRMED){
    const car=V.vehicles().get(s);assert.ok(car,s);assert.equal(car.marketPresence,'ceo_confirmed');
    const raw=release.market_additions.find(a=>a.site_slug===s);
    if(!raw.accepted?.price){assert.equal(car.priceFrom.value,null,s+' price');assert.equal(car.priceFrom.state,'unknown');}
    assert.equal(!!car.bev,ev.has(s),s+' shown in EV iff verified BEV');
    if(car.bev){assert.equal(ev.get(s).marketPresence,'ceo_confirmed');inEv.push(s);}
  }
  console.log('EV_COUNT',ev.size,'CONFIRMED_IN_EV',inEv.join(','),'CONFIRMED_NOT_IN_EV',CONFIRMED.filter(s=>!inEv.includes(s)).join(','));
  assert.ok(inEv.length>0);
  for(const c of V.vehicles().all())if(!CONFIRMED.includes(c.id))assert.ok(!c.marketPresence,c.id);
});
test('EV category count = historical 84 + independently accepted RD6 and IQL BEV - 7 research-only models', () => {
  const ev=evAll(), set=new Set(ev.map(c=>c.id));
  assert.equal(ev.length,set.size);
  for(const c of ev)assert.ok(c.bev,c.id+' must be verified BEV');
  const doc=JSON.parse(readFileSync('data/registry/verified-powertrains.json','utf8')).website_category;
  assert.equal(doc.models_in_category,86,'exactly two confirmed new BEV identities RD6 and IQL');assert.ok(set.has('riddara-rd6'));assert.ok(set.has('cadillac-escalade-iql'));
  assert.equal(ev.length,86-7);
  assert.ok(!set.has('avatr-07'),'AVATR 07 (REEV per exact grade, P2 7a9eb01) is not in the fully-electric category');
});
test('ROX rox/01 and rox/adamas (contradictory powertrain data) are in the EV category only if the verified-BEV rule passes', () => {
  const ev=new Set(evAll().map(c=>c.id));
  const rox=V.servingRows.filter(r=>/^rox/.test(r.site_slug)||/^rox\//.test(r.p1_id??r.identity??''));
  for(const r of rox){const car=V.vehicles().get(r.site_slug);console.log('ROX',r.site_slug,'bev=',!!car.bev,'inEV=',ev.has(r.site_slug),'pt=',car.powertrains.join('/'));assert.equal(ev.has(r.site_slug),!!car.bev);}
});
