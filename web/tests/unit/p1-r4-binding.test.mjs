import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(file, imports={}) { const mod={exports:{}}; vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,{module:mod,exports:mod.exports,require:n=>imports[n]??require(n),console,process,Buffer},{filename:file}); return mod.exports; }
const R=load('src/server/p1/release.ts',{'server-only':{}});
test('binding: every environment binds R8-CORR4 (E6.4, W10 P2 4098f67c) and verifies it; R5/R6 stay vendored and verifiable; the R5 fixture marker is honoured only outside production; T1 bytes never pass as R5/R6/R8',()=>{
 const prev={...process.env};
 try {
  for(const env of [{CI_ENV:'production',VERCEL_ENV:'production'},{CI_ENV:'preview',VERCEL_ENV:'preview'},{CI_ENV:'preview',VERCEL_ENV:'production'},{CI_ENV:'development',VERCEL_ENV:''},{P1_CANDIDATE:'U12-CEO3-R3'}]){
   delete process.env.P1_FIXTURE_BINDING; Object.assign(process.env,env);
   assert.equal(R.selectedBinding().record,'P1-RELEASE-U12-CEO3-R8-CORR4',JSON.stringify(env));
   assert.ok(R.releaseRoot().endsWith('p1-accepted/U12-CEO3-R8-CORR4-W10-BINDING'));
  }
  // The isolated R5 compatibility fixture: only with the exact marker AND never in production.
  for(const env of [{CI_ENV:'production',VERCEL_ENV:'production'},{CI_ENV:'preview',VERCEL_ENV:'production'},{CI_ENV:'production',VERCEL_ENV:'preview'},{CI_ENV:'production',VERCEL_ENV:''}]){
   Object.assign(process.env,env,{P1_FIXTURE_BINDING:R.R5_FIXTURE_MARKER});
   assert.equal(R.selectedBinding().record,'P1-RELEASE-U12-CEO3-R8-CORR4','production never honours the fixture: '+JSON.stringify(env));
  }
  Object.assign(process.env,{CI_ENV:'preview',VERCEL_ENV:'preview',P1_FIXTURE_BINDING:'R5'});
  assert.equal(R.selectedBinding().record,'P1-RELEASE-U12-CEO3-R8-CORR4','a wrong marker value is ignored');
  Object.assign(process.env,{CI_ENV:'preview',VERCEL_ENV:'preview',P1_FIXTURE_BINDING:R.R5_FIXTURE_MARKER});
  assert.equal(R.selectedBinding().record,'P1-RELEASE-U12-CEO3-R5');assert.ok(R.releaseRoot().endsWith('p1-accepted/U12-CEO3-R5'));
  delete process.env.P1_FIXTURE_BINDING;
  const w10=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR4-W10-BINDING'),require);assert.equal(w10.ok,true,w10.error);assert.equal(w10.ds.sha256,R.ACCEPTED_R8_CORR4_W10.dataset_content_sha256);assert.equal(R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR4'),require).ok,false);
  const corr4=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR4'),require,R.ACCEPTED_R8_CORR4);assert.equal(corr4.ok,true,corr4.error);assert.equal(corr4.ds.sha256,R.ACCEPTED_R8_CORR4.dataset_content_sha256);
  const corr3=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR3'),require,R.ACCEPTED_R8_CORR3);assert.equal(corr3.ok,true,corr3.error);assert.equal(corr3.ds.sha256,R.ACCEPTED_R8_CORR3.dataset_content_sha256);
  const corr2=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR2'),require,R.ACCEPTED_R8_CORR2); assert.equal(corr2.ok,true,corr2.error);assert.equal(corr2.ds.sha256,R.ACCEPTED_R8_CORR2.dataset_content_sha256);
  const corr1=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR1'),require,R.ACCEPTED_R8_CORR1);
  assert.equal(corr1.ok,true,corr1.error); assert.equal(corr1.ds.sha256,R.ACCEPTED_R8_CORR1.dataset_content_sha256); assert.equal(corr1.ds.universe_version,'U12-CEO3-R8-CORR1-2026-12-31');
  assert.equal(R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8'),require,R.ACCEPTED_R8_CORR1).ok,false);
  assert.equal(R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8-CORR1'),require,R.ACCEPTED_R8).ok,false);
  const r8=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R8'),require,R.ACCEPTED_R8);
  assert.equal(r8.ok,true,r8.error); assert.equal(r8.T.ENGINE_VERSION,'E6.2-2026-12-29'); assert.equal(r8.T.TRANSPORT_VERSION,'T1.2-2026-11-03');
  assert.equal(r8.ds.sha256,R.ACCEPTED_R8.dataset_content_sha256); assert.equal(r8.ds.universe_version,'U12-CEO3-R8-2026-12-29');
  const r6=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R6'),require,R.ACCEPTED_R6);
  assert.equal(r6.ok,true,r6.error); assert.equal(r6.ds.sha256,R.ACCEPTED_R6.dataset_content_sha256); assert.equal(r6.ds.universe_version,'U12-CEO3-R6-2026-12-29');
  for(const [dir,b,name] of [['R5',R.ACCEPTED_R6,'R6'],['R5',R.ACCEPTED_R8,'R8'],['R6',R.ACCEPTED_R5,'R5'],['R6',R.ACCEPTED_R8,'R8'],['R8',R.ACCEPTED_R6,'R6'],['R8',R.ACCEPTED_R5,'R5']])
   assert.equal(R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-'+dir),require,b).ok,false,dir+' bytes never pass as '+name);
  const rel=R.verifyRelease(path.resolve('p1-accepted/U12-CEO3-R5'),require,R.ACCEPTED_R5);
  assert.equal(rel.ok,true,rel.error); assert.equal(rel.T.TRANSPORT_VERSION,'T1.2-2026-11-03'); assert.equal(rel.T.ENGINE_VERSION,'E6.1-2026-10-14');
  assert.equal(rel.ds.sha256,R.ACCEPTED_R5.dataset_content_sha256); assert.equal(rel.ds.universe_version,'U12-CEO3-R5-2026-11-08');
  assert.equal(typeof rel.T.editBrief,'function');
  assert.equal(R.verifyRelease(path.resolve('p1-release'),require).ok,false);
  // R8 record pinned: status string and P2 input as the record says
  assert.equal(R.ACCEPTED_R8.record_status,'CANDIDATE (not accepted: needs the release authority)');
  assert.equal(R.ACCEPTED_R8.p2_serving_sha256,'51aa73f12445f5e3cf9e86d5de76eb90c64aa61b0450c90af323c2ab64c5008e');
  // the source cannot fall back to T1 from configuration: only R8, or R5 behind the explicit non-production marker
  const src=fs.readFileSync('src/server/p1/release.ts','utf8');
  assert.match(src,/P1_FIXTURE_BINDING === R5_FIXTURE_MARKER && process\.env\.VERCEL_ENV !== 'production' && process\.env\.CI_ENV !== 'production' \? ACCEPTED_R5 : ACCEPTED_R8_CORR4_W10;/);
 } finally { for(const k of Object.keys(process.env)) if(!(k in prev)) delete process.env[k]; Object.assign(process.env,prev); }
});
