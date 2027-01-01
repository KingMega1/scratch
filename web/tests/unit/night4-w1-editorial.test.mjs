import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
const src=readFileSync('src/server/cms/provider.ts','utf8');
const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const load=(drafts)=>{const m={exports:{}};new Function('require','module','exports',code)(id=>id==='server-only'?{}:id==='@/lib/deploy-env'?{showDrafts:()=>drafts}:null,m,m.exports);return m.exports.content()};
test('six exact BMW/MINI editorial-only photos and no X2, valid source-specific credits and exact served bytes',async()=>{
 const p=load(false), a=await p.get('bmw-mini-january-2027-ga-edition-prices-egypt');
 assert.equal(a.status,'published');assert.equal(a.publishedAt,'2027-01-01');assert.equal(a.images.length,6);
 assert.deepEqual(a.comparisonTable.en.rows.map(x=>x[2]),['1,990,000','2,290,000','2,390,000','3,990,000','2,490,000','2,690,000','2,790,000']);
 const pins=['02309398404c9889e6b629e11160a642f0078472cd329911280af067773da9bb','789f0b0b65f33425c22a2a062bffc81f4bd9f6a174f30fc96617880a85b0477b','08b14f2415e68cbc11ee9db81eafaadd52d3cd253fa7b8e4be117af45a3d0999','65f65de0321a49d4432525ac5aeaa4e345209450909b9c81983a88eb263c89e1','ac5f33c4a6c65fe96cd72a614088f4591da29b5ad45022462f4c1b33eef7bb0c','21f2b3c93fac3bba8eb9ea6451414d6a9370a3f1ef5362b33fd2085fc2a352db'];
 for(const [i,im]of a.images.entries()){assert.equal(im.press.servedSha256,pins[i]);assert.equal(createHash('sha256').update(readFileSync('public'+im.src)).digest('hex'),pins[i]);assert.match(im.press.credit,/BMW Group Newsroom/);assert.match(im.press.sourceUrl,/^https:\/\/newsroom\.bmwgroup\.com\/global\/asset\//);assert.equal(im.press.termsUrl,'https://newsroom.bmwgroup.com/global/legal-notice/');assert.doesNotMatch(im.alt.en,/X2/);assert.match(im.press.scope.en,/not Egypt-market trim/);}
 assert.ok(!(await p.list({includeDrafts:true})).filter(x=>x.slug!==a.slug).some(x=>x.images?.some(im=>im.src.includes('ga-20270101-'))));
});
test('one intended Jan2 publication-ready guide only, exact scoped facts, no claimed test result, localized pair deep links',async()=>{
 const slug='sentra-vs-hyundai-elantra-commute-transmission-guide', p=load(true), a=await p.get(slug);
 assert.equal(a.status,'published');assert.equal(a.publishedAt,'2027-01-02');assert.equal(a.updatedAt,undefined);assert.equal(a.images,undefined);
 assert.deepEqual(a.relatedModelIds,['nissan-sentra','hyundai-elantra']);
 assert.equal((await p.list({includeDrafts:true})).filter(x=>x.slug===slug).length,1);
 assert.equal((await load(false).list()).filter(x=>x.slug===slug).length,1);
 for(const held of ['car-warranty-egypt-5-or-6-years','egypt-first-registrations-selected-models-sep2025-aug2026','official-vs-listing-prices','before-you-set-a-budget','reading-registrations']){assert.equal(await load(false).get(held),null);assert.equal((await p.get(held)).status,'draft');}
 for(const l of ['ar','en']){assert.equal(a.body[l].filter(x=>x==='[[comparison-table]]').length,1);assert.equal(a.comparisonTable[l].rows.length,3);
  assert.match(a.body[l].join(' '),new RegExp('/'+l+'/compare\\?ids=nissan-sentra,hyundai-elantra'));assert.ok(a.body[l].join(' ').includes('2027'));assert.doesNotMatch(a.body[l].join(' '),/drive.google.com|٠|١|٢|٣|٤|٥|٦|٧|٨|٩/);}
 assert.match(a.body.en.join(' '),/not extended to other grades or the CN7/);assert.match(a.body.en.join(' '),/have not road-tested/);
});
