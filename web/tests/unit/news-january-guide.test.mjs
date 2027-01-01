import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync('src/server/cms/provider.ts','utf8');
const entry=(slug)=>{
 const start=src.indexOf('slug: "'+slug+'"')>=0?src.indexOf('slug: "'+slug+'"'):src.indexOf("slug: '"+slug+"'");
 assert.ok(start>=0);
 return new Function('return ('+src.slice(src.lastIndexOf('\n  {',start)+1,src.indexOf('\n  {\n    slug:',start)).trim().replace(/,$/,'')+')')();
};
const guide=entry('january-car-prices-when-to-change-your-shortlist');
const xp=entry('xpeng-september-vs-december-2026-prices');
test('Guide publication candidate carries explicitly planned date and no invented cover',()=>{
 assert.equal(guide.status,'published');assert.equal(guide.publishedAt,'2027-01-01');assert.equal(guide.type,'guide');assert.deepEqual(guide.images,[]);
 assert.deepEqual(guide.relatedModelIds,['xpeng-x9','xpeng-g9','mg-zs']);
});
test('localized evidence types, comparison values, source caveats and links',()=>{
 for(const lang of ['ar','en']){
  const table=guide.comparisonTable[lang];
  assert.equal(table.nowrapColumn,1);assert.equal(table.rows.length,5);assert.equal(table.headers.length,4);
  assert.deepEqual(table.rows.map(x=>x[1]),['3,599,000','3,649,000','3,150,000','3,150,000','1,050,000']);
  assert.equal(guide.body[lang].filter(x=>x==='[[comparison-table]]').length,1);
  const plain=guide.body[lang].join('\n');assert.ok(!/[٠-٩]/.test(plain));assert.ok(!plain.includes('drive.google'));
  for(const path of ['find-my-car','compare','cars/mg-zs','news/xpeng-september-vs-december-2026-prices'])assert.ok(plain.includes('/'+lang+'/'+path));
  assert.equal([...plain.matchAll(/\]\((\/[^)]+)\)/g)].every(m=>m[1].startsWith('/'+lang+'/')),true);
  assert.ok(guide.seo.title[lang]&&guide.seo.description[lang]);
 }
 assert.match(guide.body.en.join(' '),/not a change demonstrated by two official lists/);
 assert.match(guide.body.en.join(' '),/does not establish that the official price remained unchanged/);
 assert.match(guide.body.ar.join(' '),/مش مقارنة بين قائمتين رسميتين/);
});
test('existing XPENG slug, publication date, old cover files and figures remain while lead qualifies incomparable sources',()=>{
 assert.equal(xp.status,'published');assert.equal(xp.publishedAt,'2026-12-06');assert.equal(xp.images.length,4);
 assert.deepEqual(xp.images.map(x=>x.src),[1,2,3,4].map(i=>'/media/news/xpeng-sd-'+i+'.jpg'));
 assert.match(xp.summary.en,/September market observations/);assert.match(xp.summary.en,/Neither establishes an official price change or stability/);
 assert.doesNotMatch(xp.summary.en,/rose|is unchanged/);
 assert.match(xp.summary.ar,/مش دليل على تغير أو ثبات السعر الرسمي/);
 for(const l of ['en','ar'])for(const n of ['3,599,000','3,649,000','3,150,000','50,000'])assert.ok(xp.body[l][1].includes(n));
});
