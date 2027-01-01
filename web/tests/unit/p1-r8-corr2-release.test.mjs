import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
const root=path.resolve('p1-accepted/U12-CEO3-R8-CORR2');
const require=createRequire(import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
const recBytes=readFileSync(path.join(root,'buyer-decision/release/P1-RELEASE-U12-CEO3-R8-CORR2.json')), rec=JSON.parse(recBytes);
const T=require(path.join(root,'buyer-decision/transport/reco.js')),ds=T.loadAcceptedDataset(path.join(root,rec.dataset.path));
const p2Bytes=readFileSync('tests/fixtures/p2-pinned/be08d092efe2/catalogue-serving.release.json'),p2=JSON.parse(p2Bytes);
const byId=new Map(ds.U.models.map(m=>[m.id,m]));
const pickups=['byd/shark-6-dmo','chevrolet/s10-max','jac/t6','rely/r8','riddara/rd6'];
const ids=r=>[r.hero?.id,...(r.alternatives??[]).map(x=>x.id),r.less?.id,...(r.no_match?.nearest_above??[]).map(x=>x.id)].filter(Boolean);
test('CORR2 exact record/data/engine, every runtime hash, no mismatched P2 binding or sidecar price',()=>{
 assert.equal(sha(recBytes),'8cceb955d0f269ea2b111c9fd0226431e3d063703b02e9b5190d8e6b6addea3e');
 // Historic CORR2 source was c2e724b34973589054310f92be6916ffa1f7e2c3470710b3cd86d441be8b777d; fixture is its exact 47-source-value privacy derivative.
 assert.equal(sha(p2Bytes),'bb625daa29f60d628fb75f0e607a6ced736b6be2f10c9f8cf5ee6c1623f488e0');assert.equal(p2.revision,'be08d092efe2');
 assert.equal(rec.p2_input.files['catalogue-serving.release.json'],'c2e724b34973589054310f92be6916ffa1f7e2c3470710b3cd86d441be8b777d');
 const fixtureText=p2Bytes.toString('utf8');for(const [urn,n] of Object.entries({"urn:carindexed:evidence:ci-p2-20270101-03": 23, "urn:carindexed:evidence:ci-p2-20270101-01": 14, "urn:carindexed:evidence:ci-p2-20270101-02": 10}))assert.equal(fixtureText.split(urn).length-1,n,urn);assert.equal(rec.p2_input.revision,p2.revision);assert.equal(rec.status,'CANDIDATE (not accepted: needs the release authority)');
 for(const f of Object.values(rec.files)){const b=readFileSync(path.join(root,f.path));assert.equal(sha(b),f.sha256);assert.equal(b.length,f.bytes);}
 assert.equal(T.ENGINE_VERSION,'E6.3-2026-12-31');assert.equal(ds.sha256,'99ee6b84eec8b7f90c3819ef45f710dfba1695d395e5a205d10e44e65211bc7b');
 assert.equal(ds.U.models.length,430);assert.equal(ds.U.meta.models_in_universe,429);assert.equal(ds.U.meta.models_priced_in_universe,394);
 const selected=ds.U.models.filter(m=>m.u&&m.body==='pickup');assert.deepEqual(selected.map(m=>m.id).sort(),pickups);assert.ok(selected.every(m=>m.trims.length===0));
 let n=0;for(const e of [...p2.entries,...p2.market_additions]){const p=e.accepted?.price;if(!p)continue;n++;
 const m=byId.get(e.p1_id??e.identity);assert.ok(m?.trims?.length,e.site_slug);
 const a=[...new Set(p.trims.length?p.trims.map(t=>t.price_egp):[p.price_from])].sort((x,y)=>x-y),b=[...new Set(m.trims.map(t=>t.min))].sort((x,y)=>x-y);assert.deepEqual(a,b,e.site_slug);}
 assert.equal(n,276);
});
test('actual engine: explicit pickup unknown price, default passenger excludes, mixed union does not rank pickups, both locales',()=>{
 const base={budget:1800000,budgetMode:'around',sizePref:'medium',pt:'petrol',chinese:'prefer_not',priorities:['space'],checks:['warranty','aftersales']};
 const execute=(b,l)=>T.execute(T.normalize(b,ds),ds,{locale:l});
 for(const l of ['en','ar']){
 const pickup=execute({...base,body:['pickup'],bodyImplied:false,bodyAny:false},l);assert.equal(pickup.mode,'no_match');assert.deepEqual(ids(pickup),[]);
 assert.match(JSON.stringify(pickup.no_match),l==='ar'?/لسه مفيش أسعار بيك أب مؤكدة/:/Pickup prices are not confirmed yet/);
 const passenger=execute({...base,body:['suv']},l), mix=execute({...base,body:['suv','pickup'],bodyImplied:false,bodyAny:false},l);
 assert.deepEqual(ids(passenger),ids(mix));assert.ok(ids(mix).every(id=>!pickups.includes(id)));
 assert.deepEqual(ids(passenger).slice(0,3),['chevrolet/captiva','kia/seltos','renault/austral']);
 assert.ok(!ids(passenger).includes('mitsubishi/outlander'));assert.deepEqual(byId.get('mitsubishi/outlander').trims,[]);
 const def=execute(base,l);assert.ok(ids(def).every(id=>!pickups.includes(id)));
 }
});
