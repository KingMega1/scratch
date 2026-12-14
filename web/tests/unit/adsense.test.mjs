import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8');
const env=read('src/server/env.ts'), consent=read('src/lib/consent.ts'), gtm=read('src/components/GoogleTagManager.tsx');
const cfg=read('next.config.ts'), dicts=read('src/lib/i18n/dictionaries.ts'), slot=read('src/components/AdSlot.tsx');
test('AdSense is off unless FEATURE_ADSENSE is set, and production never shows placeholders',()=>{
 assert.match(env,/FEATURE_ADSENSE: z\.enum\(\['true', 'false'\]\)\.default\('false'\)/);
 assert.match(env,/CI_ENV === 'production' \? off/);
 assert.ok(env.includes('^ca-pub-\\d{16}$'));
});
test('consent cookie keeps the v1 value while ads are off and adds .d0/.d1 only when asked',()=>{
 assert.match(consent,/c\.ads == null \? '' : `\.d\$\{c\.ads \? 1 : 0\}`/);
 assert.match(consent,/v1\\\.a\(\[01\]\)\(\?:\\\.d\(\[01\]\)\)\?\\\.\\d\+/);
});
test('ad consent signals are granted only by a stored advertising yes',()=>{
 assert.ok(gtm.includes("ci_consent=v1\\\\.a[01]\\\\.d1\\\\."));
 assert.ok(gtm.includes("ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'"));
});
test('the AdSense script loads only after advertising consent and from Google only',()=>{
 assert.match(slot,/if \(!allowed \|\| !client \|\| !slot \|\| pushed\.current\) return;/);
 assert.ok(slot.includes('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='));
});
test('CSP widens only when ads are on, to Google ad hosts only',()=>{
 assert.match(cfg,/const ADS = process\.env\.FEATURE_ADSENSE === 'true';/);
 assert.ok(!cfg.includes("' https:'"),'no https: wildcard');
 assert.ok(cfg.includes("const ADS_EXTRA = ADS ? ` ${AD_HOSTS}` : '';"));
 assert.ok(cfg.includes("\"frame-ancestors 'none'\""));
});
test('ads never placed on Find My Car, Compare or forms',()=>{
 for(const f of ['src/app/[locale]/find-my-car','src/app/[locale]/compare','src/app/[locale]/contact']){
  if(!fs.existsSync(f))continue;
  for(const x of fs.readdirSync(f,{recursive:true}).filter(n=>/\.tsx?$/.test(n))) assert.ok(!read(`${f}/${x}`).includes('@/components/Ad'),`${f}/${x}`);
 }
});
test('ad label, consent choice and disclosures exist in both languages',()=>{
 for(const s of ["label: 'Advertisement'","label: 'إعلان'",'Ads Settings (adssettings.google.com)','adssettings.google.com).','Advertising. Lets Google show ads','الإعلانات. بتسمح لجوجل'])assert.ok(dicts.includes(s),s);
});
