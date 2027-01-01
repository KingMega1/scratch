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
    const local=p2Hero({hero_image:{...h,scope:'model_local',rights_basis:'CEO_APPROVED_OEM_OFFICIAL',credit:'Chery (official)'}});
    const localEn=renderToStaticMarkup(createElement(ImageCredit,{image:local,locale:'en'})),localAr=renderToStaticMarkup(createElement(ImageCredit,{image:local,locale:'ar'}));
    assert.match(localEn,/Official model photo — trim and model year may differ/);assert.match(localAr,/صورة رسمية للموديل/);assert.match(localEn,/Chery/);assert.doesNotMatch(localEn,/License:/);
    const localSum=renderToStaticMarkup(createElement(ImageSummary,{image:local,locale:'ar'}));assert.match(localSum,/model_local/);assert.doesNotMatch(localSum,/<a /);
  } finally { rmSync(tmp,{force:true}); }
});

test('real display overlay: pinned serving bytes, exact identities, no duplicate media, 144 materialized hero rows',()=>{
  const baseBytes=readFileSync('tests/fixtures/p2-pinned/7a9eb01/catalogue-serving.release.json');
  const active=JSON.parse(readFileSync('data/registry/catalogue-serving.release.json','utf8')); const now=new Map([...active.entries,...active.market_additions.map(e=>({...e,p1_id:null,p2_model_id:null,canonical_id:e.p2_model_id}))].map(e=>[e.site_slug,e]));
  const blob=createHash('sha1').update(Buffer.concat([Buffer.from('blob '+baseBytes.length+'\0'),baseBytes])).digest('hex');
  const reg=JSON.parse(baseBytes), overlay=JSON.parse(readFileSync('data/registry/media-display-overlay.release.json','utf8'));
  assert.equal(blob,overlay.pinned_serving_blob);
  assert.equal(blob,'afdd301746e979d493b6071e7501216a7ed9e67f');
  const oldRows=[...reg.entries,...reg.market_additions.map(e=>({...e,p1_id:null,p2_model_id:null,canonical_id:e.p2_model_id}))];
  const map=new Map(oldRows.map(e=>[e.site_slug,e]));
  const s=rm.slice(rm.indexOf('const displayBySlug ='),rm.indexOf('class JsonSnapshotReadModel'));
  const {displayImageRow,applyImageGap}=new Function('p2Hero','displayMedia',tr(rm.slice(rm.indexOf('const PRIVATE_OEM_HEROES:'),rm.indexOf('export function p2Hero'))+'\n'+s).replaceAll('export function','function')+';return {displayImageRow,applyImageGap};')(p2Hero,overlay);
  assert.equal(overlay.entries.length,144);
  assert.equal(overlay.entries.filter(r=>r.hero.scope==='global_illustrative').length,121);
  assert.equal(new Set(overlay.entries.map(r=>r.site_slug  )).size,144);
  assert.equal(new Set(overlay.entries.map(r=>r.hero.meta.served_file_sha256  )).size,144);
  assert.equal(new Set(overlay.entries.map(r=>r.hero.src  )).size,144);
  for(const row of overlay.entries){
    const orig=row.site_slug==='byd-shark-6-dmo'?now.get(row.site_slug):map.get(row.site_slug);
    assert.ok(orig,row.site_slug);assert.equal(orig.accepted.hero_image,null,row.site_slug);
    assert.equal(displayImageRow(orig),row);assert.equal(displayImageRow(now.get(row.site_slug)),row,'overlay identity and original media still match exact new serving rows');
    assert.equal(displayImageRow({...orig,p1_id:'wrong/identity'}),null);
    assert.equal(displayImageRow({...orig,accepted:{...orig.accepted,hero_image:{src:'/media/protected.jpg'}}}),null);
    if(row.site_slug==='byd-shark-6-dmo'){
      assert.equal(orig.canonical_id,'m_000432');assert.equal(row.p2_model_id,'m_000432');
      assert.equal(row.hero.scope,'global_illustrative');assert.equal(row.hero.attribution.license,'CC BY-SA 4.0');
      assert.equal(row.hero.meta.served_file_sha256,'fbe672d0c410999a6d74e16b404ed46ff02670b9274b655877d96cbded5a2342');
      assert.equal(row.gallery.length,3);assert.equal(orig.accepted.gallery?.length??0,0);
      assert.deepEqual(row.gallery.map(g=>g.attribution.license),['CC BY-SA 4.0','CC0 1.0','CC0 1.0']);
      for(const g of row.gallery){ assert.ok(p2Hero({hero_image:g}));assert.equal(createHash('sha256').update(readFileSync('public'+g.src)).digest('hex'),g.meta.served_file_sha256); }
      assert.equal(displayImageRow({...orig,canonical_id:'m_000431'}),null);
      assert.equal(displayImageRow({...orig,accepted:{...orig.accepted,gallery:[row.gallery[0]]}}),null);
    }
    if(row.site_slug==='chery-tiggo-7-pro-max'){
      assert.equal(orig.p2_model_id,null);assert.equal(orig.canonical_id,'m_000362');
      assert.equal(now.get(row.site_slug).canonical_id,'m_000362');
      assert.equal(displayImageRow({...orig,canonical_id:'m_000087'}),null);
      assert.equal(orig.accepted.gallery.length,2);assert.equal(now.get(row.site_slug).accepted.gallery.length,2);
      assert.ok(orig.accepted.gallery.every(g=>g.src!==row.hero.src));
      assert.equal(row.remove_gallery_src,null);
      assert.equal(row.hero.scope,'model_local');assert.equal(row.hero.quality_class,'WEB');
      assert.equal(row.hero.meta.model_year,null);assert.equal(row.hero.meta.trim,null);
      assert.equal(row.hero.sha256,'8ada076faec13117f06714a6c3e077cf172c07a699c4281adfee438f1858486d');
      assert.equal(row.hero.meta.served_file_sha256,'dc095bd40e00f3d2919434d5f5b2b9767a3156de7b1743cc0cf1e923220b0794');
      for(const bad of [{...row.hero,status:'HOLD'},{...row.hero,rights_basis:'not accepted'},{...row.hero,credit:''},{...row.hero,source_url:'javascript:alert(1)'},{...row.hero,meta:{...row.hero.meta,trim:'Comfort'}},{...row.hero,meta:{...row.hero.meta,model_year:2027}},{...row.hero,meta:{...row.hero.meta,alt_ar:''}}]) assert.equal(p2Hero({hero_image:bad}),null);
      const local=p2Hero({hero_image:row.hero});assert.equal(local.scope,'model_local');assert.equal(local.credit,'Chery (official)');assert.equal(local.attribution,undefined);
      cars.set('chery-tiggo-7-pro-max',{image:local,brand:{en:'Chery',ar:'شيري'},model:{en:'Tiggo 7 Pro Max',ar:'تيجو 7 برو ماكس'}});
      const f=resultPhotos({'chery/tiggo-7-pro-max':'chery-tiggo-7-pro-max'},'ar')['chery/tiggo-7-pro-max'];
      assert.equal(f.scope,'model_local');assert.equal(f.credit,local.credit);assert.equal(f.sourcePage,local.sourcePage);assert.equal(f.alt,local.alt.ar);
    }
    const w3 = {
      'hyundai-ioniq-5':['m_000155','WEB','708f64d49734ebb653f13a525131d3b8414088e2a10f98c9bec0d99e25a3f6e8'],
      'hyundai-ioniq-6':['m_000156','HQ','368b9087596b9dfaf2feb2b451f52e74e9ff72c543d76baaf0bb901a51bf40c2'],
      'toyota-land-cruiser-prado':['m_000412','HQ','1c2b0cf939ce6e554ab6e5a00f4b952b99444eab4ebb414b61776d8f7e9e8bcc']
    }[row.site_slug];
    if(w3){
      assert.equal(row.p2_model_id,w3[0]);assert.equal(orig.p2_model_id??orig.canonical_id,w3[0]);
      assert.equal(row.hero.scope,'model_local');assert.equal(row.hero.rights_basis,'CEO_APPROVED_OEM_OFFICIAL');
      assert.equal(row.hero.quality_class,w3[1]);assert.equal(row.hero.meta.served_file_sha256,w3[2]);
      assert.equal(row.hero.meta.model_year,null);assert.equal(row.hero.meta.trim,null);
      assert.equal(row.remove_gallery_src,null);assert.deepEqual(row.hero.flags,[]);if(w3[1]==='WEB')assert.equal(row.hero.meta.source_quality_class,'LOW_RES');
      assert.equal(displayImageRow({...orig,p2_model_id:'wrong-id'}),null);
    }
    const w4 = {
      'toyota-fortuner':['m_000262','HQ','bdd71840a405fd24345c56a41b1067dec3409b8e2cdf80a57a1a6f33304e8bbe'],
      'hyundai-staria':['m_000381','HQ','07ad0a8f0f09971ed4fd65ed01bb6dbf586f1cc52994b3f6b5277ba1ab1287dc'],
      'honda-hr-v':['m_000428','HQ','2300505106bfc626382e0e33b6237fef64ced7913493f36ead9cad0a7427ddbf'],
      'honda-cr-v':['m_000295','HQ','6b20d409ae9d8d533e063b9620cae61bfc5d06fb1415f8409fce48dba7f49947'],
      'hyundai-santa-fe':['m_000158','WEB','de7dbdcde612d4575b3dac50bb310d7f28beffb4a81a63993afd36396367d702'],
      'hyundai-i30':['m_000153','HQ','c926fb6dd79489c48b33994ab910adb3c5dbb8dd5a185f449d44c0d09b7174f0']
    }[row.site_slug];
    if(w4){
      assert.equal(row.p2_model_id,w4[0]);assert.equal(orig.p2_model_id??orig.canonical_id,w4[0]);
      assert.equal(row.hero.scope,'model_local');assert.equal(row.hero.rights_basis,'CEO_APPROVED_OEM_OFFICIAL');
      assert.equal(row.hero.quality_class,w4[1]);assert.equal(row.hero.meta.served_file_sha256,w4[2]);
      assert.equal(row.hero.meta.model_year,null);assert.equal(row.hero.meta.trim,null);assert.equal(row.remove_gallery_src,null);
      assert.deepEqual(row.hero.flags,[]);if(w4[1]==='WEB')assert.equal(row.hero.meta.source_quality_class,'LOW_RES');
      assert.equal(displayImageRow({...orig,p2_model_id:'wrong-id'}),null);
      if(row.site_slug==='hyundai-i30'){
        const img=p2Hero({hero_image:row.hero});
        assert.match(img.variantNote.en,/Hatchback pictured.*Fastback/);assert.match(img.variantNote.ar,/هاتشباك.*الفاستباك/);
        assert.equal(displayImageRow({...orig,p2_model_id:'m_000430'}),null);
        assert.equal(p2Hero({hero_image:{...row.hero,meta:{...row.hero.meta,variant_note:{en:'Hatchback'}}}}),null);
      }
    }
    const last5 = {
      'jac-js8-pro':['m_000164','3efe2b06fd37b02e4bd6baadcfb1c536f27ae3465ebbc47996b05157eaf9e55a'],
      'kgm-torres':['m_000017','c5714b36ed2d2b73d43baa9798b1559de7f2867c26984a786fdd0dfc1b651eff'],
      'dfsk-600':['m_000104','58960f89c7575a561a4278535f9a594139e98e1229523eec4de962ef96d3994b'],
      'hongqi-e-hs9':['m_000148','b13491529fa51125ab7f252ad2cb319f54e8b222e266c0055040f3fd493f0cba'],
      'hongqi-hs3':['m_000149','9b99a1f98eda16bbc5edb8ec4a4d1ba5734457b07b8bf3a04177d20d254d8a7b']
    }[row.site_slug];
    if(last5){
      assert.equal(row.p2_model_id,last5[0]);assert.equal(orig.p2_model_id??orig.canonical_id,last5[0]);
      assert.equal(row.hero.scope,'model_local');assert.equal(row.hero.rights_basis,'CEO_APPROVED_OEM_OFFICIAL');assert.equal(row.hero.quality_class,'WEB');assert.equal(row.hero.meta.source_quality_class,'LOW_RES');assert.equal(row.hero.meta.served_file_sha256,last5[1]);
      assert.equal(row.hero.meta.model_year,null);assert.equal(row.hero.meta.trim,null);assert.equal(row.remove_gallery_src,null);assert.deepEqual(row.hero.flags,[]);
      assert.equal(displayImageRow({...orig,p2_model_id:'wrong-id'}),null);
    }
    if(row.site_slug==='bmw-1-series'){
      assert.equal(orig.p2_model_id,null);assert.equal(orig.canonical_id,'m_000316');
      assert.equal(now.get(row.site_slug).canonical_id,'m_000316');
      assert.equal(displayImageRow({...orig,canonical_id:'m_000315'}),null);
      assert.equal(displayImageRow({...orig,canonical_id:null}),null);
      assert.equal(displayImageRow({...orig,p2_model_id:'m_000315'}),null);
    }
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
