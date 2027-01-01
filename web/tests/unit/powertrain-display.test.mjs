import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
import {loadInputs} from '../../scripts/build-catalogue-release.mjs';
const [snap,,cw]=loadInputs(), release=JSON.parse(readFileSync('data/registry/catalogue-serving.release.json','utf8'));
function runtime(path, dependencies){const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const module={exports:{}};new Function('require','module','exports',code)(id=>{if(id==='server-only')return {};if(id in dependencies)return dependencies[id];if(id.endsWith('ceo_fact_decisions.json'))return JSON.parse(readFileSync('p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_fact_decisions.json','utf8'));if(id.endsWith('ceo_price_overrides.json'))return JSON.parse(readFileSync('p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_price_overrides.json','utf8'));throw Error(id)},module,module.exports);return module.exports;}
const V=runtime('src/server/vehicles/read-model.ts',{'@data/registry/universe.snapshot.json':snap,'@data/registry/display-crosswalk.TEMP.json':cw,'@data/registry/catalogue-serving.release.json':release,'@data/registry/arabic-names.p2.json':JSON.parse(readFileSync('data/registry/arabic-names.p2.json','utf8')),'@data/registry/media-display-overlay.release.json':JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8')),'@data/registry/media-verified.json':JSON.parse(readFileSync('data/registry/media-verified.json','utf8')),...evMocks()});

const idx=JSON.parse(readFileSync('data/registry/verified-powertrains.json','utf8')).models;
/* D3 (QA of 0df1d2d): the Fuel type slot of 25 model pages showed the price-state text "Price not available yet". These are exactly the 25 cars the
   read model gives no powertrain label (identity typed ev without verified-BEV evidence). A label is shown only where P2's per-version powertrains
   (VP-1, verified-powertrains.json) are all one non-ev value; every other car shows an honest "Not available yet" field. */
const D3_SLUGS=['arcfox-alpha-s5','arcfox-alpha-t5','arcfox-t1','avatr-07','byd-atto-8','geely-monjaro','genesis-gv70','hyundai-ioniq','vgv-u70p-plus','xiaomi-su7','xpeng-g7','xpeng-x9','byd-song-l','byd-tang-l','bmw-i4','arcfox-kaola-s','forthing-friday','gac-aion-lx','hongqi-eh7','hongqi-ehs7','rehigh-rh6','rehigh-rh8','xpeng-mona-m03','denza-b3','deepal-s09'];
const LABELLED={'avatr-07':['reev'],'byd-atto-8':['phev'],'xpeng-g7':['reev'],'xpeng-x9':['reev']};
test('D3: the 25 affected pages: verified label only where every accepted version agrees, otherwise empty (rendered as "Not available yet")',()=>{
  assert.equal(D3_SLUGS.length,25);assert.equal(new Set(D3_SLUGS).size,25);
  const empty=V.vehicles().all().filter(c=>c.powertrains.length===0).map(c=>c.id), labelled=Object.keys(LABELLED);
  assert.deepEqual([...empty,...labelled].sort(),[...D3_SLUGS,'hyundai-i30-station-wagon'].sort(),'only the historic 25 plus new exact unknown-fuel Wagon; none of the historic 25 lost');
  for(const [s,pt] of Object.entries(LABELLED)){const c=V.vehicles().get(s);assert.deepEqual(c.powertrains,pt,s);assert.equal(!!c.bev,false,s);
    const m=idx[c.p1Id];assert.ok(m.trims.length&&m.trims.every(t=>t.pt===pt[0]),s+' label is supported by every accepted version');}
  assert.deepEqual(V.vehicles().get('hyundai-i30-station-wagon').powertrains,[],'Wagon source does not establish fuel');
  for(const s of D3_SLUGS.filter(x=>!LABELLED[x]))assert.deepEqual(V.vehicles().get(s).powertrains,[],s+' stays unlabelled (no verified single non-ev powertrain)');
});
test('D3 negative controls: no other car changes label (mixed or ev-typed models keep exactly the previous display); EV stays excluded',()=>{
  assert.deepEqual(V.vehicles().get('byd-sealion-6').powertrains,['hybrid']);assert.deepEqual(V.vehicles().get('lynk-co-900').powertrains,['hybrid']);
  for(const s of ['avatr-07','xpeng-g7','xpeng-x9','byd-atto-8'])assert.ok(!V.vehicles().get(s).powertrains.includes('ev'),s);
  assert.equal(!!V.vehicles().get('zeekr-007').bev,true,'verified BEV unaffected');
});
test('D3 source: the Fuel type slot never prints a price-state text',()=>{
  const page=readFileSync('src/app/[locale]/cars/[slug]/page.tsx','utf8');
  assert.match(page,/\[c\.spec\.powertrain, car\.priceFrom\.gaScope \? <GaPowertrainUnknown locale=\{locale\} \/> : car\.powertrains\.length \? car\.powertrains\.map\(p => t\.pt\[p\]\)\.join\(' \/ '\) : t\.catalog\.na\]/);
  assert.ok(!/c\.spec\.powertrain[^\n]*state\.unknown/.test(page));
  const d=readFileSync('src/lib/i18n/dictionaries.ts','utf8');assert.ok(d.includes("na: 'Not available yet'")&&d.includes("na: 'غير متاح بعد'"));
});
/* D2: the Qashqai source grade "Tekna Plus 4WD" is not a served version. */
test('D2: Qashqai specs no longer list the unserved grade under "Applies to"; the observation and the FWD drive fact are kept',()=>{
  const q=V.vehicles().get('nissan-qashqai'),spec=k=>q.p2.specs.find(s=>s.key===k).facts;
  const served=q.trims.map(t=>t.label);assert.deepEqual(served,['N-connecta','N-connecta+ 2T','Tekna 2T','N-Design e-PWR']);
  for(const s of q.p2.specs)for(const f of s.facts)assert.ok(!(f.scope??'').includes('Tekna Plus 4WD'),s.key+' scope');
  const drive=spec('drive');assert.equal(drive.length,1);assert.equal(drive[0].value,'FWD');assert.equal(drive[0].scope,'Qashqai N-connecta, Qashqai N-connecta Plus, Qashqai Tekna');assert.equal(drive[0].unlisted,undefined);
  const boot=spec('boot_l').find(f=>f.value==='455');assert.ok(boot,'the 455 L observation is kept');assert.equal(boot.scope,null);assert.deepEqual(boot.unlisted,['Qashqai Tekna Plus 4WD']);
  const cyl=spec('cylinders')[0];assert.equal(cyl.scope,'Qashqai N-connecta, Qashqai N-connecta Plus, Qashqai Tekna');assert.deepEqual(cyl.unlisted,['Qashqai Tekna Plus 4WD']);
  // canonical data untouched
  const e=release.entries.find(x=>x.p1_id==='nissan/qashqai');assert.ok(JSON.stringify(e.accepted.specs).includes('Qashqai Tekna Plus 4WD'));
});
test('D2 negative controls: only the exact allowlisted grade of the exact model is touched',()=>{
  assert.deepEqual(Object.keys(V.UNLISTED_SOURCE_GRADES),['nissan/qashqai']);assert.deepEqual(V.UNLISTED_SOURCE_GRADES['nissan/qashqai'],['Qashqai Tekna Plus 4WD']);
  const f={value:'1',unit:'',scope:'Qashqai Tekna',issuer:'x',sourceUrl:null};
  assert.deepEqual(V.withUnlisted(f,V.UNLISTED_SOURCE_GRADES['nissan/qashqai']),f,'other grade names are untouched');
  assert.deepEqual(V.withUnlisted({...f,scope:null},['a']),{...f,scope:null});
  assert.deepEqual(V.withUnlisted({...f,scope:'A, B'},['B']),{...f,scope:'A',unlisted:['B']});
  let n=0;for(const c of V.vehicles().all())for(const s of c.p2?.specs??[])for(const x of s.facts)if(x.unlisted){n++;assert.equal(c.id,'nissan-qashqai');}
  assert.ok(n>=2);
});
