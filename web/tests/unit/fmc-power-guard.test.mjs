import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
// Find My Car: model-level hp is shown only when verified for the exact displayed version(s) (src/server/recommendation/power-guard.ts).
const code=ts.transpileModule(readFileSync('src/server/recommendation/power-guard.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};new Function('module','exports',code)(mod,mod.exports);const G=mod.exports;
const ROOT='p1-accepted/U12-CEO3-R5/buyer-decision';
const T=require('../../'+ROOT+'/transport/reco.js'), ds=T.loadAcceptedDataset(ROOT+'/datasets/U12-CEO3-R5-2026-11-08/recommendation_view.json');
const models=ds.U.models, byId=Object.fromEntries(models.map(m=>[m.id,m]));
const HP=/\bhp\b|حصان/;
const run=(b,locale='en')=>T.execute(T.normalize(JSON.parse(JSON.stringify(b)),ds),ds,{locale});
const soueast={body:['suv'],budget:1400000,budgetMode:'around',stretch:false,chinese:'open',brandsOnly:['soueast']};

const S06={id:'s',hp:[156,197,355],powertrains:['petrol','hybrid'],year:2027,trims:[
 {label:'Highline 1.5L Turbo',min:1370000,year:2027},{label:'Highline Plus 1.5L Turbo',min:1390000,year:2027,pt:'petrol'},
 {label:'Premium 1.6L Turbo',min:1510000,year:2027},{label:'DM Intelligent 1.5L Turbo PHEV',min:1689000,year:2027}]};
const shown=(...i)=>i.map(k=>S06.trims[k]);
test('rule: verified only when every current version is displayed, or one hp value on one powertrain',()=>{
 assert.equal(G.powerVerified(S06,shown(1)),false,'only Highline Plus petrol shown');
 assert.equal(G.powerVerified(S06,shown(0,1,2)),false,'PHEV (355 hp) not shown');
 assert.equal(G.powerVerified(S06,shown(0,1,2,3)),true,'all versions shown: model-level "up to" is exact');
 assert.equal(G.powerVerified(S06,null),false);
 assert.equal(G.powerVerified({hp:[197],powertrains:['petrol'],trims:[{label:'a',min:1,year:1},{label:'b',min:2,year:1}]},[{label:'a',min:1}]),true,'B: one hp, one powertrain');
 assert.equal(G.powerVerified({hp:[148],powertrains:['petrol','hybrid'],trims:[{label:'a',min:1,year:1},{label:'b',min:2,year:1}]},[{label:'a',min:1}]),false,'one hp but two powertrains');
 assert.equal(G.powerVerified({powertrains:['petrol'],trims:[{label:'a',min:1,year:1}]},[{label:'a',min:1}]),false,'no hp data: nothing to show');
});
test('real engine: S06 shown with Highline only (open brief) no longer prints 355 hp; the price and version stay',()=>{
 for(const locale of ['en','ar']){
  const r=run(soueast,locale);assert.equal(r.hero.id,'soueast/s-06');assert.ok(/355/.test(JSON.stringify(r)),'precondition: raw engine prints 355 hp');
  const g=G.guardPower(r,models), s=JSON.stringify(g);
  assert.ok(!/355/.test(s));assert.ok(!HP.test(JSON.stringify([g.hero.html,g.hero.why,g.hero.trade_offs,g.hero.card])));
  assert.deepEqual(g.hero.versions,r.hero.versions);assert.deepEqual(g.hero.price_range,r.hero.price_range);assert.equal(g.result_id,r.result_id);
  assert.equal(g.hero.html.versions,r.hero.html.versions);
  assert.deepEqual(Object.keys(g),Object.keys(r));
 }
});
test('guard is pure: the input result is not mutated and verified cars keep their power line',()=>{
 const r=run(soueast),before=JSON.stringify(r);G.guardPower(r,models);assert.equal(JSON.stringify(r),before);
 // a single-hp, single-powertrain model keeps "up to N hp"
 const one=models.find(m=>m.u&&m.hp&&new Set(m.hp).size===1&&(m.powertrains||[]).length===1&&G.currentTrims(m).length>1);assert.ok(one);
 const rr=run({body:[one.body],budget:Math.max(...G.currentTrims(one).map(t=>t.min))+50000,budgetMode:'around',stretch:false,chinese:'open',brandsOnly:[one.brand_id]});
 const g=G.guardPower(rr,models);for(const c of [g.hero,...g.alternatives]){if(c.id===one.id)assert.ok(/hp/.test(c.html.specs),one.id);}
});
test('engine matrix (EN and AR): no hp text left for any unverified car; compare Power row keeps only verified cells; verified cars unchanged',()=>{
 const onSale=models.filter(m=>m.u),brands=[...new Set(onSale.map(m=>m.brand_id))];
 let n=0,changed=0;
 for(const locale of ['en','ar'])for(const br of brands)for(const bu of [900000,1500000,2500000,4000000])for(const pt of [{},{pt:'petrol'},{pt:'hybrid'}]){
  const b={budget:bu,budgetMode:'around',stretch:false,chinese:'open',bodyAny:true,brandsOnly:[br],...pt};
  let r;try{r=run(b,locale)}catch{continue}
  n++;const g=G.guardPower(r,models),cars=[g.hero,...g.alternatives].filter(Boolean),orig=[r.hero,...r.alternatives].filter(Boolean);
  if(JSON.stringify(g)!==JSON.stringify(r))changed++;
  cars.forEach((c,i)=>{const ok=G.powerVerified(byId[c.id],c.versions);
   if(!ok)assert.ok(!HP.test(JSON.stringify([c.html,c.why,c.trade_offs,c.card])),`${locale} ${c.id} ${JSON.stringify(b)}`);
   else assert.equal(JSON.stringify(c),JSON.stringify(orig[i]),'verified car is untouched');
   assert.equal(JSON.stringify(c.versions),JSON.stringify(orig[i].versions));assert.equal(JSON.stringify(c.price_range),JSON.stringify(orig[i].price_range));});
  const row=g.compare_html&&g.compare_html.match(/<tr><th scope="row">(?:Power|القوة)<\/th>(.*?)<\/tr>/);
  if(row){const cells=row[1].match(/<td[^>]*>.*?<\/td>/g);assert.equal(cells.length,cars.length);
   cells.forEach((cell,i)=>{const txt=cell.replace(/<[^>]*>/g,'').trim(),ok=G.powerVerified(byId[cars[i].id],cars[i].versions);assert.equal(HP.test(txt),ok&&HP.test(txt));if(!ok)assert.equal(txt,'—');});
   assert.ok(cars.some(c=>G.powerVerified(byId[c.id],c.versions))||cells.every(c=>/^—?$/.test(c.replace(/<[^>]*>/g,'').trim())),'a Power row with no verified cell is dropped unless it was already all-unknown (kept as released)');}
 }
 assert.ok(n>300&&changed>0,`${n} executed, ${changed} changed`);
});
test('compare row is dropped when no displayed car is verified and the table stays well-formed',()=>{
 const html='<table><tbody><tr><th scope="row">Powertrain</th><td class="is-hero">Petrol</td></tr>\n<tr><th scope="row">Power</th><td class="is-hero">up to <span class="num">355</span> hp</td><td class="">—</td></tr></tbody></table>';
 const r={hero:{id:'s',versions:[S06.trims[1]],html:{specs:'',detail:''}},alternatives:[{id:'x',versions:[],html:{specs:'',detail:''}}],compare_html:html};
 const g=G.guardPower(r,[{id:'s',...S06},{id:'x',hp:[100],powertrains:['petrol'],trims:[{label:'a',min:1,year:1}]}]);
 assert.ok(!/Power<\/th>/.test(g.compare_html)&&/Powertrain<\/th>/.test(g.compare_html)&&!/355/.test(g.compare_html)&&/<\/tbody><\/table>$/.test(g.compare_html));
});
test('an all-unknown Power row (EN "Power", AR "القوة") is preserved exactly as released; no hp is introduced',()=>{
 for(const [label,txt] of [['Power','Powertrain'],['القوة','الموتور']]){
  const html=`<table><tbody><tr><th scope="row">${txt}</th><td class="is-hero">Petrol</td><td class="">Petrol</td></tr>\n      <tr><th scope="row">${label}</th><td class="is-hero">—</td><td class="">—</td></tr>\n      <tr><th scope="row">W</th><td class="is-hero">—</td></tr></tbody></table>`;
  const r={hero:{id:'s',versions:[S06.trims[1]],html:{specs:'',detail:''}},alternatives:[{id:'x',versions:[],html:{specs:'',detail:''}}],compare_html:html};
  const g=G.guardPower(r,[{id:'s',...S06},{id:'x',hp:[100],powertrains:['petrol'],trims:[{label:'a',min:1,year:1}]}]);
  assert.equal(g.compare_html,html,label+' row kept byte-for-byte');
  assert.ok(!HP.test(g.compare_html));
  // empty cell bodies count as unknown too
  const e=html.replace(/<td class="is-hero">—<\/td><td class="">—<\/td>/,'<td class="is-hero"></td><td class=""> </td>');
  assert.equal(G.guardPower({...r,compare_html:e},[{id:'s',...S06},{id:'x',hp:[100],powertrains:['petrol'],trims:[{label:'a',min:1,year:1}]}]).compare_html,e);
 }
});
test('S06 negative: unverified 355 hp is removed while a verified 120 hp cell remains; the petrol version never leaks hybrid or 355',()=>{
 const html=(a,b)=>`<table><tbody><tr><th scope="row">Power</th><td class="is-hero">${a}</td><td class="">${b}</td></tr></tbody></table>`;
 const r={hero:{id:'s',versions:[S06.trims[1]],html:{specs:'',detail:''}},alternatives:[{id:'x',versions:[{label:'a',min:1}],html:{specs:'',detail:''}}],
  compare_html:html('up to <span class="num">355</span> hp','<span class="num">120</span> hp')};
 const g=G.guardPower(r,[{id:'s',...S06},{id:'x',hp:[120],powertrains:['petrol'],trims:[{label:'a',min:1,year:1}]}]);
 assert.ok(!/355/.test(g.compare_html),'unverified 355 hp removed');
 assert.ok(/120<\/span> hp/.test(g.compare_html),'verified 120 hp remains');
 assert.ok(/<td class="is-hero">—<\/td>/.test(g.compare_html));
 // real engine: the petrol-only S06 result (Highline Plus) shows no 355 and no hybrid/PHEV version
 for(const locale of ['en','ar']){const x=G.guardPower(run(soueast,locale),models),s=JSON.stringify(x);
  assert.ok(!/355/.test(s),locale+' 355');assert.ok(!/PHEV/.test(JSON.stringify(x.hero.versions)),locale+' PHEV version');}
});
