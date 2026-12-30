import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
import {loadInputs} from '../../scripts/build-catalogue-release.mjs';
const [snap,,cw]=loadInputs(), release=JSON.parse(readFileSync('data/registry/catalogue-serving.release.json','utf8'));
function runtime(path, dependencies){const code=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;const module={exports:{}};new Function('require','module','exports',code)(id=>{if(id==='server-only')return {};if(id in dependencies)return dependencies[id];if(id.endsWith('ceo_fact_decisions.json'))return JSON.parse(readFileSync('p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_fact_decisions.json','utf8'));if(id.endsWith('ceo_price_overrides.json'))return JSON.parse(readFileSync('p1-accepted/U12-CEO3-R5/buyer-decision/tools/ceo_price_overrides.json','utf8'));throw Error(id)},module,module.exports);return module.exports;}
const V=runtime('src/server/vehicles/read-model.ts',{'@data/registry/universe.snapshot.json':snap,'@data/registry/display-crosswalk.TEMP.json':cw,'@data/registry/catalogue-serving.release.json':release,'@data/registry/arabic-names.p2.json':JSON.parse(readFileSync('data/registry/arabic-names.p2.json','utf8')),'@data/registry/media-display-overlay.release.json':JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8')),'@data/registry/media-verified.json':JSON.parse(readFileSync('data/registry/media-verified.json','utf8')),...evMocks()});

/* P2 waves 2+3 (0c64900, 7a9eb01) as served: DFSK E5/E5 Plus keep the exact P2 version label REEV and are not fully electric; AVATR 07 is not fully electric
   (REEV per exact grade); Nissan Sentra / Qashqai facts. The site adds no plug-in or range-extender wording of its own to these facts. */
const slot=(c,k)=>c.specs?.[k]?.value??c.specs?.[k];
test('DFSK E5 / E5 Plus: P2 version label REEV, hybrid family, never fully electric',()=>{
  for(const [s,price] of [['dfsk-e5',1294900],['dfsk-e5-plus',1494900]]){const c=V.vehicles().get(s);assert.ok(c,s);
    const all=[...c.trims,...c.otherCohorts.flatMap(x=>x.trims)];assert.deepEqual(all.map(t=>t.label),['REEV'],s);assert.equal(all[0].official.value,price,s);
    assert.equal(!!c.bev,false,s);assert.ok(!c.powertrains.includes('ev'),s);}
});
test('AVATR 07 (P2 7a9eb01): three REEV grades at the unchanged prices; not in the fully-electric set',()=>{
  const c=V.vehicles().get('avatr-07');assert.ok(c);assert.equal(!!c.bev,false);assert.ok(!c.powertrains.includes('ev'));
  assert.deepEqual([...c.trims,...c.otherCohorts.flatMap(x=>x.trims)].map(t=>[t.label,t.modelYear,t.official.value]),[['RWD Luxury',2027,2290000],['AWD Premium',2027,2690000],['AWD Premium Vision',2027,2790000]]);
  const rows=release.entries.find(e=>e.p1_id==='avatr/07').accepted.price.trims;assert.deepEqual(rows.map(t=>t.powertrain),['reev','reev','reev']);
});
test('Nissan Sentra and Qashqai facts as served from P2 0c64900+',()=>{
  const q=release.entries.find(e=>e.p1_id==='nissan/qashqai'),s=release.entries.find(e=>e.p1_id==='nissan/sentra');
  assert.equal(JSON.stringify(q.accepted.specs.drive).includes('FWD'),true,'Qashqai drive is FWD');assert.equal(JSON.stringify(q.accepted.specs.drive).includes('AWD'),false);
  assert.deepEqual(V.vehicles().get('nissan-qashqai').trims.map(t=>t.label),['N-connecta','N-connecta+ 2T','Tekna 2T','N-Design e-PWR']);
  assert.equal(V.vehicles().get('nissan-sentra').trims[0].label,'Premium');
  assert.equal(JSON.stringify(s.accepted.specs.transmission).length>2,true,'Sentra transmission is present');
});
