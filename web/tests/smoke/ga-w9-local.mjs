import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
const base=process.env.SMOKE_BASE_URL??'http://127.0.0.1:3494', output=process.env.GA_W9_QA_OUT??'../../handoff';
const get=async path=>{const r=await fetch(base+path);assert.ok(r.ok,path+' '+r.status);return r.json()};
const hash=b=>createHash('sha256').update(b).digest('hex');
const checks=[],imgChecks=[],apiChecks=[],errors=[],compareScroll=[];
const h=await get('/api/health');
assert.equal(h.catalogue_serving.sha256,'4098f67c0d5041bb9e28cc37e4b4ae8947a621aba0e744f763e9c55881121b14');assert.equal(h.recommendation.dataset_sha256,'ffd0df1d4a5eaa78168ed972d9a217920b142814c6cca7e8e4a95b3bbb7d604b');assert.equal(h.recommendation.integrity,true);
const rows=[];for(let i=1;;i++){const j=await get('/api/v1/cars?page='+i);rows.push(...j.items.map(car=>({car,page:i})));if(i>=j.pages)break}
assert.equal(rows.length,426);assert.equal(rows.filter(x=>x.car.image).length,154);assert.equal(new Set(rows.map(x=>x.car.id)).size,426);
const map=new Map(rows.map(x=>[x.car.id,x]));
const overlay=JSON.parse(await fs.readFile('data/registry/media-display-overlay.release.json'));
const imageRows=overlay.entries.slice(60,64);
for(const r of imageRows){const {car}=map.get(r.site_slug),i=car.image;assert.equal(i.src,r.hero.src);assert.equal(i.fit,'contain');assert.equal(i.alt.en,r.hero.meta.alt_en);assert.equal(i.alt.ar,r.hero.meta.alt_ar);assert.equal(i.credit,r.hero.credit);assert.equal(i.scope,'model_local');assert.equal(i.sourcePage, r.site_slug==='kia-carnival'?r.hero.source_url:null);const bytes=Buffer.from(await(await fetch(base+i.src)).arrayBuffer());assert.equal(hash(bytes),r.hero.meta.served_file_sha256);apiChecks.push({id:r.site_slug,sha:hash(bytes),credit:i.credit,scope:i.scope});}
const ga=['bmw-x1','bmw-x2','mini-countryman'];
// Read expected exact prices/labels/counts from individually reviewed safe public delta; dedicated unit checks pin exact values.
const exactDelta=JSON.parse(await fs.readFile('tests/fixtures/p2-reviewed/GA-W9-safe-public-exact-delta.json'));
const w9=['avatr-07','byd-atto-8','xpeng-g7','xpeng-gx','jaecoo-j7-phev','jaecoo-j8-phev'];
for(const id of [...ga,...w9,...imageRows.map(x=>x.site_slug)]){assert.deepEqual((await get('/api/v1/cars/'+id)).car,map.get(id).car);}
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const width of [320,390,1440]) for(const locale of ['ar','en']){
 const context=await browser.newContext({viewport:{width,height:width===1440?900:844},isMobile:width!==1440,deviceScaleFactor:1,hasTouch:width!==1440});
 await context.addCookies([{name:'ci_consent',value:'v1.a0.'+Date.now(),url:base}]);const page=await context.newPage();await page.route('**/*',async r=>{if(new URL(r.request().url()).origin!==base)return r.abort();return r.continue()});
 page.on('pageerror',e=>errors.push({width,locale,error:e.message}));
 const nav=async(path)=>{const response=await page.goto(base+'/'+locale+path,{waitUntil:'load',timeout:30000});assert.equal(response.status(),200,path);await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});const bounds=await page.evaluate(()=>({w:innerWidth,c:document.documentElement.clientWidth,s:document.documentElement.scrollWidth,dir:document.documentElement.dir}));assert.ok(Math.abs(bounds.c-width)<=1&&bounds.s<=width+1,JSON.stringify({path,width,locale,bounds}));assert.equal(bounds.dir,locale==='ar'?'rtl':'ltr');checks.push({width,locale,path,bounds});
 if(path.startsWith('/compare?')){
  const sc=await page.evaluate(async()=>{
    const box=document.querySelector('.cmp-wrap');if(!box)return null;
    const old=box.scrollLeft, cols=[...box.querySelectorAll('thead th.cmp-car')], reached=[];
    for(const col of cols){
      col.scrollIntoView({block:'nearest',inline:'center'});await new Promise(r=>requestAnimationFrame(r));
      const rect=col.getBoundingClientRect(),clip=box.getBoundingClientRect();reached.push({scroll:box.scrollLeft,visible:Math.max(0,Math.min(rect.right,clip.right)-Math.max(rect.left,clip.left))});
    }
    box.scrollLeft=old;
    return{scrollWidth:box.scrollWidth,clientWidth:box.clientWidth,cols:cols.length,reached};
  });assert.ok(sc&&sc.cols>=2&&sc.reached.every(x=>x.visible>=40),JSON.stringify({width,locale,path,sc}));
  if(sc.scrollWidth>sc.clientWidth)assert.ok(new Set(sc.reached.map(x=>x.scroll)).size>1,JSON.stringify({width,locale,path,sc}));
  compareScroll.push({width,locale,path,...sc});
 }
 };
 const shot=async(label,locator=null)=>{if(locator){await locator.first().scrollIntoViewIfNeeded();}await page.screenshot({path:output+'/qa-'+width+'-'+locale+'-'+label+'.png'});};
 const checkImg=async(r,loc,where)=>{const el=loc.first();await el.scrollIntoViewIfNeeded({timeout:18000});await el.evaluate(async i=>{i.loading='eager';await i.decode()});await page.waitForFunction(e=>getComputedStyle(e).objectFit==='contain',await el.elementHandle(),{timeout:10000});const z=await el.evaluate(async i=>{return{fit:getComputedStyle(i).objectFit,alt:i.alt,nw:i.naturalWidth,nh:i.naturalHeight}});assert.equal(z.fit,'contain',where);assert.equal(z.alt,r.hero.meta['alt_'+locale]);assert.ok(z.nw>0&&z.nh>0);imgChecks.push({width,locale,id:r.site_slug,where,...z});};
 for(const id of ga){
  await nav('/cars/'+id);assert.ok(await page.locator('[data-ga-scope-note]').count(),id);assert.ok(await page.locator('[data-ga-grade-powertrain="unknown"]').count(),id);
  const note=await page.locator('[data-ga-scope-note]').innerText();assert.match(note,/GA/);assert.match(note,/2027/);
  const trim=page.locator('[data-trim]');assert.equal(await trim.count(),map.get(id).car.trims.length);assert.equal(await trim.locator('[data-price-kind="official"]').count(),0);assert.equal(await trim.locator('[data-price-kind="ga-edition-scope"]').count(),map.get(id).car.trims.length);
  if(id==='bmw-x1'){await shot('GA-detail',page.locator('[data-ga-scope-note]'));}
  await nav('/cars?brand='+id.split('-')[0]);const card=page.locator('[data-model-id="'+id+'"]');if(await card.count())assert.ok(await card.locator('[data-ga-price-scope]').count());else{await nav('/cars?page='+map.get(id).page);assert.ok(await page.locator('[data-model-id="'+id+'"] [data-ga-price-scope]').count());}
 }
 await nav('/compare?ids=bmw-x1,bmw-x2,mini-countryman');assert.equal(await page.locator('[data-ga-grade-powertrain="unknown"]').count(),3);assert.ok(await page.locator('[data-ga-price-scope]').count()>=3);await shot('GA-compare',page.locator('[data-ga-grade-powertrain="unknown"]'));
 for(const id of w9){await nav('/cars/'+id);const car=map.get(id).car;const n=(car.p2?.specs??[]).flatMap(x=>x.facts).filter(f=>f.sourceGradeScope).length+(car.p2?.warranty??[]).filter(x=>x.fact.sourceGradeScope).length;
 assert.equal(await page.locator('[data-source-grade-scope]').count(),n,id+' exact scoped facts');
 const text=await page.locator('body').innerText();assert.doesNotMatch(text,/urn:carindexed:evidence:/);
 if(id==='avatr-07'){assert.match(text,/1620|1,620/);assert.match(text,/1610|1,610/);await shot('W9-avatr-detail',page.locator('[data-source-grade-scope]'));}
 if(id==='xpeng-g7'){assert.match(text,/CLTC/);await shot('W9-g7-detail',page.locator('[data-source-grade-scope]'));}
 }
 for(const group of [['avatr-07','xpeng-g7','xpeng-gx'],['byd-atto-8','jaecoo-j7-phev','jaecoo-j8-phev']]){
 await nav('/compare?ids='+group.join(','));assert.ok(await page.locator('[data-source-grade-scope]').count());assert.doesNotMatch(await page.locator('body').innerText(),/urn:carindexed:evidence:/);await shot('W9-compare-'+group[0],page.locator('[data-source-grade-scope]'));
 }
 for(const r of imageRows){
 const id=r.site_slug,p=map.get(id).page;await nav('/cars?page='+p);await checkImg(r,page.locator('[data-model-id="'+id+'"] img[src="'+r.hero.src+'"]'),'browse');
 await nav('/cars/'+id);await checkImg(r,page.locator('img[src="'+r.hero.src+'"]'),'detail');const credit=page.locator('p[data-photo-scope="model_local"]');assert.ok(await credit.count(),id);if(id!=='kia-carnival')assert.equal(await credit.locator('a').count(),0);if(width!==1440)await shot('hero-'+id,page.locator('img[src="'+r.hero.src+'"]'));
 await nav('/compare?ids='+id+',chery-tiggo-7-pro');await checkImg(r,page.locator('img[src="'+r.hero.src+'"]'),'compare');
 }
 // Baseline unchanged catalogue/detail journeys, plus Compare control. Same true viewport and direction guard.
 await nav('/cars/chery-tiggo-7-pro');await nav('/compare?ids=chery-tiggo-7-pro,kia-sportage');
 await context.close();
 }
}finally{await browser.close();await fs.writeFile(output+'/qa-ga-w9-actual.json',JSON.stringify({health:h,apiChecks,checks,imgChecks,compareScroll,errors},null,2));}
assert.deepEqual(errors,[]);console.log('Actual local API: 426 models, 154 heroes, 4 exact original hashes. Browser:',checks.length,'page navigation/direction/no horizontal overflow,',imgChecks.length,'image placements;',compareScroll.length,'Compare scroll checks; no JS errors.');
