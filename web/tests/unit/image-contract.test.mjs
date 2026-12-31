import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import ts from 'typescript';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
// Fixture-only contract tests (no canonical data, no accepted global image exists yet): projection -> PublicImage -> FMC photo -> credit markup.
const tr=(s,jsx)=>ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:jsx?ts.JsxEmit.ReactJSX:undefined}}).outputText;
const rm=readFileSync('src/server/vehicles/read-model.ts','utf8'),fmc=readFileSync('src/server/recommendation/fmc.ts','utf8');
const p=rm.slice(rm.indexOf('const nonEmpty ='),rm.indexOf('/* P2 accepted price'));
const c=rm.slice(rm.indexOf('export function customerSource'),rm.indexOf('\n}',rm.indexOf('export function customerSource'))+2);
const f=fmc.slice(fmc.indexOf('export function resultPhotos'),fmc.indexOf('export function execute(',fmc.indexOf('export function resultPhotos')));
const cars=new Map();
const {p2Hero,resultPhotos}=new Function('vehicles',tr([c,p,f].join('\n').replaceAll('export function','function'))+';return {p2Hero,resultPhotos};')(()=>cars);
const t={src:'/media/p2/models/chery-tiggo-7-pro/01.webp',source_url:'https://www.chery-eg.com/en/car/tiggo-7-pro',status:'ACCEPT',flags:[],credit:'Chery Egypt',meta:{alt_en:'Grey Chery',alt_ar:'شيري رمادية'}};
const h={...t,src:'/media/p2/models/fixture.webp',source_url:'https://example.org/photo',scope:'global_illustrative',rights_basis:'COMMONS_LICENSED',sha256:'a'.repeat(64),meta:{...t.meta,served_file_sha256:'b'.repeat(64)},attribution:{title:'Photograph',author:'Author',source_url:'https://example.org/photo',license:'CC BY-SA 4.0',license_url:'https://creativecommons.org/licenses/by-sa/4.0/',changes:{en:'Resized only',ar:'تم تغيير الحجم فقط'}}};
test('local Tiggo 7 Pro hero keeps contain, native alt, no illustrative scope',()=>{
  const local=p2Hero({accepted:{hero_image:t}});
  assert.equal(local.fit,'contain');assert.equal(local.scope,undefined);assert.equal(local.alt.ar,'شيري رمادية');assert.equal(local.alt.en,'Grey Chery');
});
test('global illustrative fixture: contain, bilingual alt and attribution reach FMC photos',()=>{
  const image=p2Hero({accepted:{hero_image:h}});
  assert.equal(image.scope,'global_illustrative');assert.equal(image.fit,'contain');
  cars.set('fixture',{image,brand:{en:'Generic',ar:'عربي'},model:{en:'Model',ar:'موديل'}});
  assert.equal(resultPhotos({a:'fixture'},'ar').a.alt,h.meta.alt_ar);assert.equal(resultPhotos({a:'fixture'},'en').a.alt,h.meta.alt_en);
  assert.deepEqual(resultPhotos({a:'fixture'},'ar').a.attribution,image.attribution);assert.equal(resultPhotos({a:'fixture'},'en').a.fit,'contain');
});
test('unsafe or incomplete global rows fail closed; legacy shape unchanged',()=>{
  for(const bad of [{...h,status:'HOLD'},{...h,flags:['X']},{...h,src:'/media/../s.webp'},{...h,rights_basis:null},{...h,sha256:'no'},{...h,meta:{...h.meta,alt_ar:''}},{...h,attribution:{...h.attribution,license_url:'javascript:alert(1)'}},{...h,attribution:{...h.attribution,changes:{en:'Resized'}}},{...h,attribution:null}])
    assert.equal(p2Hero({accepted:{hero_image:bad}}),null);
  assert.deepEqual(p2Hero({accepted:{hero_image:{src:'/media/models/kia-sportage.webp',credit:'Kia Egypt',source_url:'https://example.test/kia'}}}),{src:'/media/models/kia-sportage.webp',credit:'Kia Egypt',sourcePage:'https://example.test/kia',flags:[]});
});
test('ImageCredit renders AR and EN illustrative label with source/license links and changes',async()=>{
  const tmp='tests/unit/.tmp-image-credit.mjs';
  writeFileSync(tmp,tr(readFileSync('src/components/ImageCredit.tsx','utf8'),true));
  try{
    const {ImageCredit,ImageSummary}=await import('./.tmp-image-credit.mjs');
    const a=p2Hero({accepted:{hero_image:h}});
    const en=renderToStaticMarkup(createElement(ImageCredit,{image:a,locale:'en'})),ar=renderToStaticMarkup(createElement(ImageCredit,{image:a,locale:'ar'}));
    assert.match(en,/Illustrative model photo/);assert.match(en,/href="https:\/\/example.org\/photo"/);assert.match(en,/href="https:\/\/creativecommons.org\/licenses\/by-sa\/4.0\/"/);assert.match(en,/Resized only/);
    assert.match(ar,/صورة توضيحية للموديل/);assert.match(ar,/تم تغيير الحجم فقط/);assert.match(ar,/CC BY-SA 4.0/);
    const sum=renderToStaticMarkup(createElement(ImageSummary,{image:a,locale:'ar'}));assert.doesNotMatch(sum,/<a /);assert.match(sum,/صورة توضيحية/);
    assert.equal(renderToStaticMarkup(createElement(ImageSummary,{image:p2Hero({accepted:{hero_image:t}}),locale:'en'})),'');
  } finally { rmSync(tmp,{force:true}); }
});

test('real display overlay: pinned serving bytes, exact identities, no duplicate media, 39 materialized files',()=>{
  const baseBytes=readFileSync('tests/fixtures/p2-pinned/7a9eb01/catalogue-serving.release.json');
  const active=JSON.parse(readFileSync('data/registry/catalogue-serving.release.json','utf8')); const now=new Map([...active.entries,...active.market_additions.map(e=>({...e,p1_id:null,p2_model_id:null}))].map(e=>[e.site_slug,e]));
  const blob=createHash('sha1').update(Buffer.concat([Buffer.from('blob '+baseBytes.length+'\0'),baseBytes])).digest('hex');
  const reg=JSON.parse(baseBytes), overlay=JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8'));
  assert.equal(blob,overlay.pinned_serving_blob);
  assert.equal(blob,'afdd301746e979d493b6071e7501216a7ed9e67f');
  const oldRows=[...reg.entries,...reg.market_additions.map(e=>({...e,p1_id:null,p2_model_id:null}))];
  const map=new Map(oldRows.map(e=>[e.site_slug,e]));
  const s=rm.slice(rm.indexOf('const displayBySlug ='),rm.indexOf('class JsonSnapshotReadModel'));
  const {displayImageRow,applyImageGap}=new Function('p2Hero','displayMedia',tr(s).replaceAll('export function','function')+';return {displayImageRow,applyImageGap};')(p2Hero,overlay);
  assert.equal(overlay.entries.length,39);
  assert.equal(overlay.entries.filter(r=>r.hero.scope==='global_illustrative').length,38);
  assert.equal(new Set(overlay.entries.map(r=>r.site_slug)).size,39);
  assert.equal(new Set(overlay.entries.map(r=>r.hero.meta.served_file_sha256)).size,39);
  assert.equal(new Set(overlay.entries.map(r=>r.hero.src)).size,39);
  for(const row of overlay.entries){
    const orig=map.get(row.site_slug);
    assert.ok(orig,row.site_slug);assert.equal(orig.accepted.hero_image,null,row.site_slug);
    assert.equal(displayImageRow(orig),row);assert.equal(displayImageRow(now.get(row.site_slug)),row,'overlay identity and original media still match exact new serving rows');
    assert.equal(displayImageRow({...orig,p1_id:'wrong/identity'}),null);
    const image=p2Hero({hero_image:row.hero});
    assert.ok(image,row.site_slug);assert.equal(image.fit,'contain');
    const sha=createHash('sha256').update(readFileSync('public'+image.src)).digest('hex');
    assert.equal(sha,row.hero.meta.served_file_sha256,row.site_slug);
    assert.deepEqual(applyImageGap(['NO_VERIFIED_HERO_IMAGE','NO_ACCEPTED_PRICE'],image),
      row.hero.scope==='global_illustrative'?['NO_VERIFIED_HERO_IMAGE','NO_ACCEPTED_PRICE']:['NO_ACCEPTED_PRICE']);
    if(row.remove_gallery_src){
      assert.equal(row.site_slug,'chery-tiggo-7-pro');
      assert.equal(image.scope,undefined);
      assert.equal(orig.accepted.gallery.filter(g=>g.src===row.remove_gallery_src).length,1);
    }
  }
});
