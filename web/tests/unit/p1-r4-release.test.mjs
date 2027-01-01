import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
const root=path.resolve('p1-accepted/U12-CEO3-R5');
const rec=JSON.parse(fs.readFileSync(path.join(root,'buyer-decision/release/P1-RELEASE-U12-CEO3-R5.json')));
const keys=['engine','parser','copy_i18n','presentation_extracted','redaction','transport','schema','dataset_manifest','dataset_view'];
test('R5 accepted release matches all required release bytes and versions; P5 serves its exact P2 input',()=>{
 assert.equal(rec.status,'ACCEPTED');assert.equal(rec.acceptance.p2.commit,'723748dfd32a7b88ef56b3bc55893fdd19ed7a0c');
 // 29 Dec 2026: P5 serves P2 7a9eb01 (serving sha256 51aa73f1…, the P2 input of P1 R8); the R5 record still pins its own older P2 input (723748d, 02139f41).
 assert.equal(createHash('sha256').update(fs.readFileSync('tests/fixtures/p2-pinned/7a9eb01/catalogue-serving.release.json')).digest('hex'),'51aa73f12445f5e3cf9e86d5de76eb90c64aa61b0450c90af323c2ab64c5008e');
 // R5's own P2 input stays verifiable from a pinned byte copy of the 723748d export (isolated fixture; never served)
 assert.equal(createHash('sha256').update(fs.readFileSync('tests/fixtures/p2-pinned/723748d/catalogue-serving.release.json')).digest('hex'),rec.p2_input.files['catalogue-serving.release.json']);
 assert.equal(rec.p2_input.files['catalogue-serving.release.json'],'02139f4146067089942fcdcc945e4008ad567a12095f84a3f0fc993c1c4f3a81');
 for(const k of keys){const f=rec.files[k],b=fs.readFileSync(path.join(root,f.path));assert.equal(createHash('sha256').update(b).digest('hex'),f.sha256,k);assert.equal(b.length,f.bytes,k);}
 const T=createRequire(import.meta.url)(path.join(root,'buyer-decision/transport/reco.js'));
 const ds=T.loadAcceptedDataset(path.join(root,rec.dataset.path));
 assert.equal(T.TRANSPORT_VERSION,'T1.2-2026-11-03');assert.equal(T.ENGINE_VERSION,rec.engine_version);assert.equal(ds.sha256,rec.dataset.content_sha256);
 assert.equal(rec.p2_input.commit,'723748dfd32a7b88ef56b3bc55893fdd19ed7a0c');
 const source=fs.readFileSync('src/server/p1/release.ts','utf8');
 assert.match(source,/record: 'P1-RELEASE-U12-CEO3-R5'/); assert.match(source,/record: 'P1-RELEASE-U12-CEO3-R6'/); assert.match(source,/record: 'P1-RELEASE-U12-CEO3-R8'/);assert.match(source,/record: 'P1-RELEASE-U12-CEO3-R8-CORR1'/);assert.match(source,/\? ACCEPTED_R5 : ACCEPTED_R8_CORR4_W10;/);
});
for(const suite of ['ceo_failures','buyer_scenarios','named_cars']) test('R5 independent '+suite,()=>{
 const r=spawnSync(process.execPath,[path.join(root,'buyer-decision/tests/'+suite+'.test.js'),path.join(root,rec.dataset.path)],{encoding:'utf8'});
 assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
});
test('P5 independent price parity: bound R8 P1 version prices equal the served P2-accepted prices for every accepted model (no tolerated list)',()=>{
 const p2=JSON.parse(fs.readFileSync('tests/fixtures/p2-pinned/7a9eb01/catalogue-serving.release.json','utf8'));
 const view=JSON.parse(fs.readFileSync('p1-accepted/U12-CEO3-R8/buyer-decision/datasets/U12-CEO3-R8-2026-12-29/recommendation_view.json','utf8'));
 const P1=new Map(view.models.map(m=>[m.id,m]));let n=0;const bad=[];
 for(const e of [...p2.entries,...(p2.market_additions??[])]){const p=e.accepted?.price;if(!p)continue;n++;
  const m=P1.get(e.p1_id??e.identity);if(!m?.trims?.length){bad.push(e.site_slug+': no P1 price');continue;}
  const a=[...new Set(p.trims.length?p.trims.map(t=>t.price_egp):[p.price_from])].sort((x,y)=>x-y), b=[...new Set(m.trims.map(t=>t.min))].sort((x,y)=>x-y);
  if(JSON.stringify(a)!==JSON.stringify(b))bad.push(`${e.site_slug}: P2 ${a} vs P1 ${b}`);}
 assert.equal(n,276);assert.deepEqual(bad,[],'zero tolerated price discrepancies between served P2 and the bound P1 R8 view');
 // no accepted price for VW Passat in P2; P1 carries only a non-official market figure (CEO 21 Oct policy), never official
 assert.ok(!p2.entries.find(e=>e.p1_id==='volkswagen/passat').accepted?.price);
 assert.ok(P1.get('volkswagen/passat').trims.every(t=>t.official!==true));
});
