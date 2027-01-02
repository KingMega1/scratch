import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { adaptIntent, markComparison } from '../../src/lib/recommendation/intent-boundary.ts';
import { strictSevenDataset, explicitSeats } from '../../src/lib/recommendation/seat-dataset.ts';
const require=createRequire(import.meta.url);
const root='../../p1-accepted/U12-CEO3-R8-CORR4-W10-BINDING/buyer-decision/';
const T=require(root+'transport/reco.js');
const ds=T.loadAcceptedDataset(new URL(root+'datasets/U12-CEO3-R8-CORR4-2027-01-01/recommendation_view.json',import.meta.url).pathname);
const rows=JSON.parse(fs.readFileSync(new URL('../fixtures/fmc-adaptive-language.json',import.meta.url)));
const serving=JSON.parse(fs.readFileSync(new URL('../../data/registry/catalogue-serving.release.json',import.meta.url)));
export function assertExpected(b,c){for(const [k,v] of Object.entries(c.expect)){let a=b[k]??null;if(k==='prioritiesIncludes')a=b.priorities?.includes(v)?v:null;if(k==='unresolved')a=!!b.unresolved?.length;if(k==='comparison')a=b.comparison===true;if(Array.isArray(v))assert.deepEqual([...a].sort(),[...v].sort(),`${c.id} ${k}`);else assert.equal(a,v,`${c.id} ${k}`);}}
for(const c of rows)test('buyer language '+c.id,()=>{const raw=T.understand(c.text,ds,{locale:c.locale});const b=markComparison(c.text,T.normalize(adaptIntent(c.text,raw,s=>T._internals.P.parse(s,ds.U.models)),ds));assertExpected(b,c);});
const scope=strictSevenDataset(ds,serving,T._internals.E.currentTrims);const by=Object.fromEntries(scope.U.models.map(m=>[m.id,m]));
test('hard 7-seat: 5-seat version excluded; ambiguous Peugeot not falsely eligible',()=>{assert.deepEqual(by['peugeot/5008'].seats,[]);assert.deepEqual(by['hyundai/santa-fe'].seats,[]);assert.deepEqual(by['chery/tiggo-8'].trims.map(t=>t.label),['1.5T 6DCT Comfort 7 Seat','1.5T 6DCT Luxury 7 Seat']);assert.deepEqual(by['kia/ev9'].trims.map(t=>t.label),['GT-line 7-Seats']);assert.deepEqual(by['opel/frontera'].trims.map(t=>t.label),['GS Line 7 Seater']);});
test('narrowing preserves exact source prices, ids, year and input immutability',()=>{const base=Object.fromEntries(ds.U.models.map(m=>[m.id,m]));for(const m of scope.U.models.filter(m=>m.seats?.includes(7))){for(const t of m.trims){assert.ok(T._internals.E.currentTrims(base[m.id]).some(x=>x.label===t.label&&x.min===t.min&&x.year===t.year));assert.ok(explicitSeats(t.label)>=7);}}assert.deepEqual(base['peugeot/5008'].seats,[5,7]);assert.equal(scope.sha256,ds.sha256);});
test('hard seven seat and budget rank through frozen engine, only verified versions',()=>{const b={budget:2500000,budgetMode:'max',stretch:false,seats:7,body:['suv']};const r=T.execute(b,scope,{locale:'en'});assert.ok(r.hero);for(const car of [r.hero,...r.alternatives])for(const v of car.versions){assert.ok(explicitSeats(v.label)>=7);assert.ok(v.min<=2500000);}assert.notEqual(r.hero.id,'peugeot/5008');});
test('no later grade promoted from older year when latest price grade unknown',()=>{const input={U:{models:[{id:'x/a',u:true,body:'suv',seats:[7],trims:[{label:'7 Seats',year:2025,min:100},{label:'Base',year:2026,min:110}]}]}};const e={entries:[{p1_id:'x/a',accepted:{price:{trims:[{label:'7 Seats',model_year:2025,price_egp:100},{label:'Base',model_year:2026,price_egp:110}]}}}]};const out=strictSevenDataset(input,e,T._internals.E.currentTrims);assert.deepEqual(out.U.models[0].seats,[]);});
