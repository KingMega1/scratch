import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const root=path.resolve('p1-accepted/U12-CEO3-R8-CORR1'), oldRoot=path.resolve('p1-accepted/U12-CEO3-R8'), sha=b=>createHash('sha256').update(b).digest('hex');
const recBytes=fs.readFileSync(path.join(root,'buyer-decision/release/P1-RELEASE-U12-CEO3-R8-CORR1.json')),rec=JSON.parse(recBytes);
const oldBytes=fs.readFileSync(path.join(oldRoot,'buyer-decision/datasets/U12-CEO3-R8-2026-12-29/recommendation_view.json')),old=JSON.parse(oldBytes);
const T=require(path.join(root,'buyer-decision/transport/reco.js')),ds=T.loadAcceptedDataset(path.join(root,rec.dataset.path));
const byId=new Map(ds.U.models.map(m=>[m.id,m]));
const E=T._internals.E;
test('CORR1 exact release bytes and manifest; historical R8 remains unchanged',()=>{
 assert.equal(sha(recBytes),'bda0cab538c50889df1f5c7a0eb34b510cb6ef6cef4a14b32211e31507449d02');
 assert.equal(sha(oldBytes),'c98415728b9900b312b6d55216a59101a6534369ca016d734ca5e0333b33179c');
 assert.equal(rec.status,'CANDIDATE (not accepted: needs the release authority)');
 for(const [k,f] of Object.entries(rec.files)){ const b=fs.readFileSync(path.join(root,f.path));assert.equal(sha(b),f.sha256,k);assert.equal(b.length,f.bytes,k); }
 assert.equal(ds.sha256,'cf78ff20d125bbca315525fad3c2a73ea1d188f8608dc5a3d0711d89fbcace72');assert.equal(T.ENGINE_VERSION,'E6.2-2026-12-29');
 assert.equal(ds.U.meta.models_in_universe,425);assert.equal(ds.U.meta.models_priced_in_universe,395);
 assert.deepEqual(ds.U.models.map(m=>m.id),old.models.map(m=>m.id));
 assert.deepEqual(ds.U.models.filter((m,i)=>JSON.stringify(m)!==JSON.stringify(old.models[i])).map(m=>m.id),['mitsubishi/outlander']);
 assert.deepEqual(byId.get('mitsubishi/outlander').trims,[]);assert.equal(byId.get('mitsubishi/outlander').u,true);
});
test('CORR1 all 276 accepted P2 price models match served P1 price sets with zero tolerated discrepancies; exact m216 absent price',()=>{
 const p=fs.readFileSync('tests/fixtures/p2-pinned/7a9eb01/catalogue-serving.release.json');assert.equal(sha(p),rec.p2_input.files['catalogue-serving.release.json']);
 const p2=JSON.parse(p);let n=0;const bad=[];
 const out=p2.entries.find(e=>e.p1_id==='mitsubishi/outlander');assert.ok(out);assert.equal(out.accepted.price,null);
 for(const e of [...p2.entries,...(p2.market_additions??[])]){const p=e.accepted?.price;if(!p)continue;n++;const m=byId.get(e.p1_id??e.identity);if(!m?.trims?.length){bad.push(e.site_slug+': no P1 price');continue;} const a=[...new Set(p.trims.length?p.trims.map(t=>t.price_egp):[p.price_from])].sort((x,y)=>x-y),b=[...new Set(m.trims.map(t=>t.min))].sort((x,y)=>x-y);if(JSON.stringify(a)!==JSON.stringify(b))bad.push(e.site_slug+': P2 '+a+' vs P1 '+b);}
 assert.equal(n,276);assert.deepEqual(bad,[]);
});
test('around semantics unchanged, exact bilingual copy is honest, stale Outlander cannot qualify',()=>{
 const b={sizePref:'medium',budget:1800000,budgetMode:'around',body:['suv'],pt:'petrol',chinese:'prefer_not',priorities:['space'],checks:['warranty','aftersales']};
 assert.deepEqual(E.territory(b),{budget:1800000,ceil:1980000,floor:1260000,mode:'around'});
 assert.deepEqual(E.eligibility(byId.get('mitsubishi/outlander'),b,E.territory(b)),{status:'unknown',reason:'price'});
 assert.equal(E.eligibility(byId.get('mitsubishi/outlander-sport'),b,E.territory(b)).status,'eligible');
 assert.match(T._internals.I.S.en.s_budget('1.8M','around',false),/up to 10% above; lower-priced options may also fit/);
 assert.match(T._internals.I.S.ar.s_budget('1.8M','around',false),/لحد 10% زيادة.*الاختيارات الأرخص/);
 assert.equal(T._internals.I.S.en.s_budget('1.8M','max',false),'Up to 1.8M, firm');
});
