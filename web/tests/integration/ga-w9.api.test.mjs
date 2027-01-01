import {test} from 'node:test';
import assert from 'node:assert/strict';
const BASE=process.env.FMC_BASE_URL||'http://127.0.0.1:3497';
const api=async(locale,brief)=>{const r=await fetch(BASE+'/api/v1/recommendation',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'execute',locale,brief})});assert.ok(r.ok);return r.json()};
const ga={'bmw/x1':[2490000,2690000],'bmw/x2':[2790000],'mini/countryman':[1990000,2290000,2390000,3990000]};
const items=r=>[r.hero,...(r.alternatives??[])].filter(Boolean);
const ctx={edition:'GA Edition',price_scope:'GA_EDITION_CBU_METALLIC_RETAIL',printed_date:'2027-01-01',effective_date:null,assembly:'CBU',paint:'Metallic',grade_powertrain:null};
for(const [id,prices] of Object.entries(ga))for(const locale of ['en','ar']){
 test(id+' '+locale+' exact P5 FMC open, source scope and unknown fuel',async()=>{
 const brief={budget:Math.max(...prices),budgetMode:'max',stretch:false,pt:'open',body:['suv'],shortlist:[id],brandsOnly:[id.split('/')[0]]};
 const j=await api(locale,brief),r=j.result;assert.equal(r.hero.id,id);
 assert.deepEqual(r.hero.versions.map(x=>x.min),prices);assert.ok(r.hero.versions.every(x=>x.year===null&&x.powertrain===null));
 for(const t of r.hero.versions)assert.deepEqual(t.price_context,ctx);
 assert.match(r.hero.price_note.text,/GA Edition/);assert.match(r.hero.price_note.text,locale==='en'?/1 Jan 2027/:/1 يناير 2027/);
 assert.doesNotMatch(JSON.stringify(r.hero.versions),/E-Favoured|E-JCW|M35i|drive\.google\.com|urn:carindexed/);
 });
 test(id+' '+locale+' hard fuels/negation exclude unknown grade from results and above-budget',async()=>{
 for(const [pt,ptNo] of [['petrol',[]],['no_ev',[]],['ev',[]],['bev',[]],['open',['ev']]]){
 const j=await api(locale,{budget:Math.max(...prices),budgetMode:'max',stretch:false,pt,ptNo,body:['suv'],shortlist:[id],brandsOnly:[id.split('/')[0]]}),r=j.result;
 assert.ok(!items(r).some(x=>x.id===id));assert.ok(!(r.no_match?.nearest_above||[]).some(x=>x.id===id));assert.match(r.notices.map(x=>x.text).join(' '),locale==='en'?/GA Edition price list does not confirm the powertrain/:/قائمة أسعار GA Edition لا تحدد نوع المحرك/);
 }
 });
}
