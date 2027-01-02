import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
const J=p=>JSON.parse(readFileSync(p,'utf8')), sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const DATA='data/registry/catalogue-serving.release.json', OVER='data/registry/media-display-overlay.release.json', DELTA='tests/fixtures/p2-reviewed/GA-W9-safe-public-exact-delta.json';
const data=J(DATA), delta=J(DELTA), overlay=J(OVER), by=new Map([...data.entries,...data.market_additions].map(e=>[e.p2_model_id,e])), EV=evMocks();
const runtime=(file,deps={})=>{
 const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',code)(id=>{
  if(id==='server-only')return {};
  if(id in deps)return deps[id];if(id in EV)return EV[id];
  if(id.startsWith('@data/'))return J(id.slice(1));
  if(id.startsWith('../../../p1-accepted/'))return J(id.slice(9));
  throw Error('Unexpected import '+id);
 },mod,mod.exports);return mod.exports;
};
const V=runtime('src/server/vehicles/read-model.ts'),Q=runtime('src/server/vehicles/query.ts',{'./read-model':V});
const C=id=>V.vehicles().get(id);
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
const shaText=x=>createHash('sha256').update(x).digest('hex');
test('exact GA-W9 nine-model historical invariants preserved through W10 scoped append',()=>{
 assert.equal(sha(DATA),'4098f67c0d5041bb9e28cc37e4b4ae8947a621aba0e744f763e9c55881121b14');
 assert.equal(sha(DELTA),'fa6644493607d127de31fb363b57b93abe9bcfd3ca454bd64079a7d4aebfb71d');assert.equal(data.revision,'1646947f7e4c');
 const w10=J('tests/fixtures/p2-reviewed/W10-safe-public-exact-delta.json'), prior=new Map([...by].map(([id,row])=>[id,structuredClone(row)]));
 for(const op of w10.operations){const row=prior.get(op.model_id),specs=row.accepted.specs;
  for(const [field,added] of Object.entries(op.append_scoped_spec_facts)){for(const fact of added){const i=specs[field].findIndex(f=>canonical(f)===canonical(fact));assert.ok(i>=0);specs[field].splice(i,1);}if(!specs[field].length)delete specs[field];}
  assert.equal(shaText(canonical(row)),op.old_safe_model_record_sha256);
 }
 const affected=new Set(delta.operations.map(x=>x.model_id)),rest=Object.fromEntries([...prior].filter(([k])=>!affected.has(k)));
 assert.equal(by.size,433);assert.equal(Object.keys(rest).length,424);assert.equal(shaText(canonical(rest)),'ca2132a88e752ba367a206008804f5ce31a14cd66240ceb9cd997f1fb77136e5');
 assert.doesNotMatch(readFileSync(DELTA,'utf8'),/drive:|drive\.google\.com|docs\.google\.com|https?:\/\//);
});
const GA={'m_000059':['bmw-x1',[2490000,2690000]],'m_000060':['bmw-x2',[2790000]],'m_000212':['mini-countryman',[1990000,2290000,2390000,3990000]]};
test('GA exact 7 prices, current null MY/effective/fuel and explicitly scoped price DTO, no historical current cohort',()=>{
 for(const [id,[slug,prices]] of Object.entries(GA)){
  const e=by.get(id),c=C(slug),p=V.p2Price(e);
  assert.equal(c.priceFrom.value,prices[0]);assert.deepEqual(c.trims.map(t=>t.official.value),prices);
  assert.equal(c.priceFrom.modelYear,null);assert.equal(c.priceFrom.gaScope.printedListDate,'2027-01-01');assert.equal(c.priceFrom.gaScope.gradePowertrain,null);assert.equal(c.priceFrom.gaScope.effectiveDate,null);
  assert.equal(c.otherCohorts.length,0);assert.equal(c.changes.length,0);
  assert.equal(p.trims.length,prices.length);assert.ok(p.trims.every(t=>t.modelYear===null&&t.official.gaScope.priceScope==='GA_EDITION_CBU_METALLIC_RETAIL'&&t.official.sources.every(s=>s.effectiveDate===null&&s.url===null)));
  assert.doesNotMatch(JSON.stringify(c.trims),/E-Favoured|E-JCW|M35i|1.5 A\/T sDrive18i M Sport|drive\.google\.com|urn:carindexed/);
 }
});
test('malformed GA current source never falls back to an old current price',()=>{
 for(const id of Object.keys(GA)){
  const e=by.get(id);
  const cases=[x=>x.accepted.price.trims[0].price_egp++,x=>delete x.accepted.price.price_scope,x=>x.accepted.price.trims[0].powertrain='Petrol',x=>x.accepted.price.trims[0].model_year=2027,x=>x.accepted.price.trims[0].effective_date='2027-01-01',x=>x.accepted.price.trims[0].label='Other',x=>x.accepted.price=null];
  for(const mutate of cases){const bad=structuredClone(e);mutate(bad);const p=V.p2Price(bad);assert.equal(p.priceFrom.state,'unknown');assert.equal(p.priceFrom.value,null);assert.equal(p.trims.length,0);}
 }
});
test('W9 scoped source-grade machine facts: exactly current whitelist 67, native-only not expanded',()=>{
 const counts={'avatr-07':16,'byd-atto-8':21,'xpeng-g7':12,'xpeng-gx':18,'jaecoo-j7-phev':0,'jaecoo-j8-phev':0};
 let seen=0;
 for(const [id,n] of Object.entries(counts)){
  const car=C(id),f=(car.p2?.specs??[]).flatMap(s=>s.facts).filter(x=>x.sourceGradeScope).concat((car.p2?.warranty??[]).map(w=>w.fact).filter(x=>x.sourceGradeScope));
  assert.equal(f.length,n,id);assert.ok(f.every(x=>x.scope===null&&x.sourceUrl===null&&x.sourceGradeScope.includes('price')));
  assert.doesNotMatch(JSON.stringify(f),/drive\.google\.com|urn:carindexed/);seen+=f.length;
 }
 assert.equal(seen,67);const native=delta.operations.filter(x=>x.operation.startsWith('append')).reduce((a,x)=>a+Object.values(x.append_scoped_spec_facts).flat().length+x.append_native_warranty_facts.length,0);assert.equal(native,131);
});
test('AVATR AWD height 1610 separate from historical RWD 1620; REEV stays non-BEV',()=>{
 const c=C('avatr-07'),h=c.p2.specs.find(s=>s.key==='height_mm').facts;
 assert.equal(h.find(f=>f.value==='1620').scope,'RWD Luxury');assert.match(h.find(f=>f.value==='1610').sourceGradeScope,/Premium-AWD; Premium Vision-AWD only/);
 assert.deepEqual(c.powertrains,['reev']);assert.ok(!c.bev);
 const b=c.p2.specs.find(s=>s.key==='battery_kwh').facts.find(f=>f.sourceGradeScope);assert.equal(b.value,'39.05');assert.match(b.unit,/LFP; 1C/);
});
test('G7 CLTC standard/20-inch separate, WLTC fuel separate, no priced grade binding',()=>{
 const c=C('xpeng-g7'),s=c.p2.specs.find(x=>x.key==='total_range_km').facts.filter(f=>f.sourceGradeScope);
 assert.deepEqual(s.map(f=>f.value).sort(),['1647','1704']);assert.ok(s.every(f=>f.unit.includes('CLTC')));
 assert.match(s.find(f=>f.value==='1704').unit,/standard wheel setup/);assert.match(s.find(f=>f.value==='1647').sourceGradeScope,/optional 20-inch wheels only/);
 const fuel=c.p2.specs.find(x=>x.key==='fuel_consumption_l100').facts.find(f=>f.sourceGradeScope);assert.equal(fuel.value,'2.24');assert.match(fuel.unit,/WLTC combined/);
 assert.ok(!c.bev);
});
test('BYD Luxury/Ultra source-grade facts remain separate; held AC conflict not introduced',()=>{
 const c=C('byd-atto-8'),s=c.p2.specs.find(x=>x.key==='ev_range_km').facts;
 assert.ok(s.some(f=>f.value==='~100'&&f.sourceGradeScope?.includes('Luxury')&&f.unit.includes('cycle unstated')));
 const seats=c.p2.specs.find(x=>x.key==='seats').facts;assert.ok(seats.some(f=>f.sourceGradeScope?.includes('Luxury')));assert.ok(seats.some(f=>!f.sourceGradeScope));
 assert.ok(!c.p2.specs.find(x=>x.key==='max_ac_kw')?.facts.some(f=>f.sourceGradeScope));assert.ok(!c.bev);
});
test('GX source-grade AWD Flagship only; warranty source distinct, no length/6.19 or inferred price assignment',()=>{
 const c=C('xpeng-gx'),s=c.p2.specs.flatMap(x=>x.facts);
 assert.ok(s.some(f=>f.sourceGradeScope?.includes('AWD Flagship REEV')));assert.ok(!c.p2.specs.find(x=>x.key==='length_mm'));
 assert.ok(!s.some(f=>f.value==='6.19'));assert.equal(c.p2.warranty.length,1);assert.match(c.p2.warranty[0].fact.sourceGradeScope,/distributor warranty/);
 assert.deepEqual(c.powertrains,['reev']);
});
const imagePins={'kia-carnival':['m_000296','b73d1d713880281d8761117d3b4dcff0fceb5879dbbfc6d85067587e09e2a4fe','HQ'],
 'avatr-07':['m_000041','74c4bae082e67ddace808c21b921a73c5976b82c1f62f70be5bd874166810aac','HQ'],
 'xpeng-g7':['m_000280','2b7ce0d05c33282dbb40bca09475dae77260dba70cafeeb9a6a4ca024feabdcb','LOW_RES'],
 'xpeng-gx':['m_000401','2c9db2bc5631aad7f43b741c462a9635e2b3880c08cd758c26559303e4146707','HQ']};
test('four exact accepted hero bindings and native bytes, website-only scope and contain',()=>{
 const later=['byd-shark-6-dmo','suzuki-fronx','suzuki-s-presso','citroen-c4-x','mg-cyberster','renault-duster','bmw-3-series','bmw-7-series','mini-countryman','mitsubishi-outlander-sport','hyundai-accent-rb','mitsubishi-xpander','suzuki-swift-dzire','suzuki-swift','chery-tiggo-8-pro','peugeot-2008','chevrolet-captiva','citroen-c4','bmw-x6','bmw-ix1','dongfeng-box','dongfeng-mage','dongfeng-shine','dongfeng-008','cadillac-lyriq','genesis-electrified-g80','porsche-taycan','cadillac-escalade-iq','cadillac-vistiq','mercedes-eqa','mercedes-eqb','mercedes-eqe','mercedes-eqe-suv','mercedes-eqs-suv','mercedes-g-580-eq','audi-a6','audi-a8','audi-q2','audi-q4-e-tron','audi-rs-e-tron-gt','land-rover-range-rover','land-rover-range-rover-sport','land-rover-range-rover-evoque','land-rover-velar','jeep-grand-cherokee-l','zeekr-001','zeekr-7x','zeekr-x','zeekr-9x','smart-1','smart-3','porsche-cayenne','porsche-macan','porsche-panamera','porsche-718','lexus-rx','lexus-lx600','rox-01','geely-cool-ray','geely-city-ray','geely-emgrand','geely-gx3-pro','geely-starray','byd-f3','hyundai-elantra-cn7','cupra-terramar','fiat-tipo','citroen-c3-aircross','dfsk-e5','dfsk-e5-plus','exeed-rx','jaecoo-j7-phev','jaecoo-j8-phev','haval-h6-hev','haval-jolion-pro','jac-j7','jac-js6','volkswagen-golf','volkswagen-tayron','volkswagen-tiguan','volkswagen-touareg','skoda-karoq','skoda-kodiaq','skoda-superb','opel-corsa','proton-saga','li-auto-l6','li-auto-l7','li-auto-l9','lynk-co-02','lynk-co-06','suzuki-alto','suzuki-jimny','mitsubishi-destinator','mitsubishi-mirage','lexus-rz','genesis-g80','forthing-s7','arcfox-alpha-s5','lynk-co-08','lynk-co-900','mercedes-c-class','mercedes-e-class','mercedes-gle','mercedes-gls','ds-ds7','bmw-ix3','kaiyi-e5','bmw-5-series','mazda-3','mazda-cx-3','ds-ds4','baic-x55','bmw-ix'];assert.equal(overlay.entries.filter(r=>!later.includes(r.site_slug)).length,67);assert.equal(overlay.entries.length,181);
 for(const [slug,[mid,h,quality]] of Object.entries(imagePins)){
  const row=overlay.entries.find(x=>x.site_slug===slug),c=C(slug);
  assert.equal(row.p2_model_id,mid);assert.equal(row.hero.meta.served_file_sha256,h);assert.equal(sha('public'+row.hero.src),h);assert.equal(row.hero.quality_class,quality);
  assert.equal(c.image.fit,'contain');assert.equal(c.image.scope,'model_local');assert.ok(c.image.alt.en&&c.image.alt.ar);assert.equal(c.image.src,row.hero.src);
  if(mid!=='m_000296')assert.equal(c.image.sourcePage,null);
  assert.doesNotMatch(JSON.stringify(c.image),/drive\.google\.com|urn:carindexed/);assert.ok(!c.gaps.includes('NO_VERIFIED_HERO_IMAGE'));
 }
 assert.equal(V.vehicles().all().filter(c=>c.image&&!later.includes(c.id)).length,154);assert.equal(V.vehicles().all().filter(c=>c.image).length,268);
});
test('opaque private hero guards reject unaccepted path/source/hash and attempted wrong identity',()=>{
 for(const slug of ['avatr-07','xpeng-g7','xpeng-gx']){
  const row=overlay.entries.find(x=>x.site_slug===slug),h=row.hero;
  for(const mutate of [v=>v.src='/media/p2/models/other/hero.webp',v=>v.source_url='urn:carindexed:evidence:other',v=>v.sha256='0'.repeat(64),v=>v.meta.served_file_sha256='0'.repeat(64),v=>v.meta.trim='Other',v=>v.meta.model_year=2027]){
   const b=structuredClone(h);mutate(b);assert.equal(V.p2Hero({hero_image:b}),null);
  }
  assert.equal(V.displayImageRow({...by.get(row.p2_model_id),p2_model_id:'m_000999'}),null);
 }
});
test('verified powertrain index exact P2 bind, GA no BEV and W9 exclusions unchanged',()=>{
 const index=J('data/registry/verified-powertrains.json');assert.equal(index.source.serving_sha256,sha(DATA));
 const cars=V.vehicles().all();
 for(const slug of ['bmw-x1','bmw-x2','mini-countryman','avatr-07','xpeng-g7','byd-atto-8'])assert.ok(!cars.find(c=>c.id===slug).bev,slug);
 for(const name of ['bmw/x1','bmw/x2','mini/countryman'])assert.ok(index.models[name].trims.every(t=>t.year===null&&t.pt===null));
});
