import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {evMocks} from './helpers/ev-modules.mjs';
const J=p=>JSON.parse(readFileSync(p,'utf8')), sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const canon=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}';
const sh=x=>createHash('sha256').update(canon(x)).digest('hex');
const DATA='data/registry/catalogue-serving.release.json',OVER='data/registry/media-display-overlay.release.json',DELTA='tests/fixtures/p2-reviewed/W10-safe-public-exact-delta.json';
const data=J(DATA),delta=J(DELTA),overlay=J(OVER),idx=J('data/registry/verified-powertrains.json'),by=z=>new Map([...z.entries,...z.market_additions].map(e=>[e.p2_model_id,e]));
const map=by(data), affected=new Set(delta.operations.map(x=>x.model_id));
function load(deps={}){
 const code=ts.transpileModule(readFileSync('src/server/vehicles/read-model.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const mod={exports:{}},EV=evMocks();
 new Function('require','module','exports',code)(id=>{if(id==='server-only')return {};if(id in deps)return deps[id];if(id in EV)return EV[id];if(id.startsWith('@data/'))return J(id.slice(1));if(id.startsWith('../../../p1-accepted/'))return J(id.slice(9));throw Error('unexpected '+id);},mod,mod.exports);return mod.exports;
}
const V=load(),C=id=>V.vehicles().get(id);
const prior=structuredClone(data),priorMap=by(prior);
for(const op of delta.operations){const e=priorMap.get(op.model_id),s=e.accepted.specs;
 for(const [k,fs] of Object.entries(op.append_scoped_spec_facts)){for(const f of fs){const i=s[k].findIndex(a=>canon(a)===canon(f));assert.ok(i>=0);s[k].splice(i,1);}if(!s[k].length)delete s[k];}
}
prior.revision='8bee88d12500';
const oldOverlay=structuredClone(overlay);oldOverlay.entries=oldOverlay.entries.slice(0,64);
const oldIdx=structuredClone(idx);oldIdx.source.serving_sha256='6db41ad380e5f6d0528883c0ed999cfc4d1fc53745dfe39932531db0d51e9da0';oldIdx.source.serving_revision='8bee88d12500';
const B=load({'@data/registry/catalogue-serving.release.json':prior,'@data/registry/media-display-overlay.release.json':oldOverlay,'@data/registry/verified-powertrains.json':oldIdx});
test('exact W10 public projection, five changed, 428 unchanged, all 72 accepted facts and no price/identity mutation',()=>{
 assert.equal(sha(DATA),'4098f67c0d5041bb9e28cc37e4b4ae8947a621aba0e744f763e9c55881121b14');assert.equal(sha(DELTA),'c281bbd2ef688730e89b798c90999b8c6c54d2518d3757cd1bb15de1f82c6231');assert.equal(data.revision,'1646947f7e4c');assert.equal(map.size,433);assert.equal(affected.size,5);
 let n=0;for(const op of delta.operations){assert.equal(sh(priorMap.get(op.model_id)),op.old_safe_model_record_sha256);n+=Object.values(op.append_scoped_spec_facts).flat().length;}assert.equal(n,72);
 const rest=[...map].filter(([id])=>!affected.has(id));assert.equal(rest.length,428);assert.equal(sh(Object.fromEntries(rest)),'4d05a953b427b8ac520cd6fbd95ad2b28a1cb0973c5e4bd7174b4bf8958a28f1');
 assert.doesNotMatch(readFileSync(DELTA,'utf8'),/drive:|drive\.google\.com|docs\.google\.com|https?:\/\//);
});
test('exact 426 DTOs, 421 unchanged; affected models preserve all older data except scoped specs and exact hero additions',()=>{
 const before=new Map(B.vehicles().all().map(c=>[c.id,c]));const after=V.vehicles().all();assert.equal(after.length,426);assert.equal(before.size,426);
 const changed=['byd-m9','exeed-lx','opel-frontera','jaecoo-j5','jaecoo-j7'];for(const c of after){const old=before.get(c.id);assert.ok(old);
  if(!changed.includes(c.id)){assert.equal(canon(c),canon(old),c.id);continue}
  const o=structuredClone(old),n=structuredClone(c);
  delete o.image;delete n.image;delete o.gaps;delete n.gaps;delete o.p2;delete n.p2;assert.equal(canon(o),canon(n),c.id);
  const scoped=c.p2?.specs??[],olds=old.p2?.specs??[];for(const os of olds){const cur=scoped.find(s=>s.key===os.key);assert.ok(cur);for(const f of os.facts)assert.ok(cur.facts.some(x=>canon(x)===canon(f)),c.id+':'+os.key);}
  assert.equal(canon(c.p2?.warranty??[]),canon(old.p2?.warranty??[]),c.id+' warranty unchanged');assert.equal(canon(c.p2?.gallery??[]),canon(old.p2?.gallery??[]));
 }
});
test('W10 exactly 10 visible scoped rows (M9 8, Frontera 2), 62 native-only; no new generic or price-grade join',()=>{
 const counts={'byd-m9':8,'opel-frontera':2,'exeed-lx':0,'jaecoo-j5':0,'jaecoo-j7':0};
 let n=0;for(const[id,count]of Object.entries(counts)){const c=C(id);const f=(c.p2?.specs??[]).flatMap(s=>s.facts).filter(x=>x.sourceGradeScope);assert.equal(f.length,count,id);assert.ok(f.every(x=>x.scope===null&&x.sourceUrl===null&&x.sourceGradeScope.includes('no price-grade join')));assert.doesNotMatch(JSON.stringify(f),/drive\.google\.com|urn:carindexed/);n+=f.length;}
 assert.equal(n,10);
 const m=C('byd-m9');assert.ok(!m.bev);assert.deepEqual(m.powertrains,B.vehicles().get('byd-m9').powertrains);
 const facts=k=>m.p2.specs.find(x=>x.key===k).facts.filter(x=>x.sourceGradeScope);
 assert.equal(facts('total_range_km')[0].value,'1,000+');assert.match(facts('total_range_km')[0].unit,/WLTP combined/);assert.equal(facts('dc_charge_time_30_80')[0].value,'20');assert.equal(facts('dc_charge_time_30_80')[0].unit,'min');
 assert.deepEqual(facts('max_dc_kw').map(x=>[x.value,x.sourceGradeScope]).map(([v,s])=>[v,s.includes('Luxury')?'Luxury':'Ultra']).sort(),[['41','Ultra'],['73','Luxury']]);
 assert.equal(facts('max_ac_kw')[0].value,'7');
 const f=C('opel-frontera').p2.specs.find(x=>x.key==='boot_l').facts;assert.ok(f.some(x=>x.value==='460'&&x.unit.includes('5 seats')&&!x.sourceGradeScope));const w=f.find(x=>x.sourceGradeScope);assert.equal(w.value,'40');assert.equal(w.unit,'L with all 7 seats upright');assert.match(w.sourceGradeScope,/7-seat configuration/);
});
test('W10 exact guard rejects value, source, scope, unit, model, field, issuer tampering and never substitutes old generic',()=>{
 const op=delta.operations.find(x=>x.model_id==='m_000066'),m=map.get(op.model_id),fact=op.append_scoped_spec_facts.total_range_km[0];
 assert.ok(V.exactW10ScopedSpec(op.model_id,'total_range_km',fact));
 for(const mutation of [x=>x.value='1000',x=>x.source='https://evil.invalid/x',x=>x.applicability='Source grade: Fake; model year unstated; no price-grade join',x=>x.unit='km',x=>x.issuer='Unverified']){
  const f=structuredClone(fact);mutation(f);assert.equal(V.exactW10ScopedSpec(op.model_id,'total_range_km',f),false);
  const b=structuredClone(m);b.accepted.specs.total_range_km=[f];assert.ok(!V.p2Content(b).specs.find(s=>s.key==='total_range_km'));
 }
 assert.equal(V.exactW10ScopedSpec('m_000115','total_range_km',fact),false);assert.equal(V.exactW10ScopedSpec(op.model_id,'ev_range_km',fact),false);
});
const heroPins={'byd-m9':['m_000066','2fd1b54106993d6c9b4eb29275179887fcdb492f9f0807fe0f576ab42ccf4920'],'exeed-lx':['m_000115','9a771fec5fce97db4d91196eb2cea6d4628815641f87c227efc7222703bfc322'],'jaecoo-j7':['m_000423','4c57291011a30d4db09c61daa1723d71e2567ba7edb36c9e2eb7d0b42af5f2bb']};
test('three exact HQ heroes, prior 151 preserved, 154 local; exact scope/fit and private links fail-closed',()=>{
 assert.equal(overlay.entries.length,67);assert.equal(sh(oldOverlay),'b5a781b4c6c17e5867567061ad458263da2cd04398da6846f0afec9fd7bf5538');
 for(const[id,[mid,h]]of Object.entries(heroPins)){const row=overlay.entries.find(x=>x.site_slug===id),c=C(id);assert.equal(mid,row.p2_model_id);assert.equal(row.hero.meta.served_file_sha256,h);assert.equal(sha('public'+row.hero.src),h);assert.equal(row.hero.quality_class,'HQ');assert.equal(c.image.scope,'model_local');assert.equal(c.image.fit,'contain');assert.equal(c.image.sourcePage,null);assert.ok(c.image.alt.en&&c.image.alt.ar);assert.ok(c.image.variantNote.en&&c.image.variantNote.ar);assert.doesNotMatch(JSON.stringify(c.image),/urn:carindexed|drive\.google\.com/);
 for(const mutate of [x=>x.src='/media/p2/models/wrong/hero.webp',x=>x.sha256='0'.repeat(64),x=>x.source_url='urn:wrong',x=>x.meta.served_file_sha256='0'.repeat(64),x=>x.meta.model_year=2027,x=>x.meta.trim='Elite']){const b=structuredClone(row.hero);mutate(b);assert.equal(V.p2Hero({hero_image:b}),null);}
 assert.equal(V.displayImageRow({...map.get(mid),p2_model_id:'m_000999'}),null);
 }
 assert.equal(V.vehicles().all().filter(c=>c.image).length,154);assert.equal(B.vehicles().all().filter(c=>c.image).length,151);
 assert.equal(C('opel-frontera').image,null);assert.equal(C('jaecoo-j5').image,null);
 assert.equal(idx.source.serving_sha256,sha(DATA));assert.equal(V.vehicles().all().filter(c=>c.bev).length,79);
});
