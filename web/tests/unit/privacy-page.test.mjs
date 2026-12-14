import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const src=fs.readFileSync('src/lib/i18n/dictionaries.ts','utf8');
const page=fs.readFileSync('src/app/[locale]/[page]/page.tsx','utf8');
test('privacy page no longer says the site never asks for a mobile or email',()=>{
 assert.ok(!src.includes('We do not currently ask for a mobile number or email'));
 assert.ok(!src.includes('مش بنطلب رقم موبايل أو إيميل لاستخدام الموقع حاليًا'));
});
test('privacy page covers the request form, dealer sharing, storage and deletion in both languages',()=>{
 for(const s of ['Authorised dealers','private storage at our hosting provider (Vercel)','To see, correct or delete your request, email hello@carindexed.com','الموزعين المعتمدين','مساحة تخزين خاصة','hello@carindexed.com.'])assert.ok(src.includes(s),s);
});
test('email-copy paragraph shows only when the email reply is switched on',()=>{
 assert.match(page,/leadEmailEnabled\(\) \? <section><h2>\{dict\(locale\)\.privacy\.email\[0\]\}/);
});
test('privacy page discloses Google Analytics user-provided data in both languages',()=>{
 for(const s of ['Only with your analytics consent, Google Analytics may also receive the email and mobile number','بموافقتك على كوكيز التحليلات بس، ممكن جوجل أناليتكس'])assert.ok(src.includes(s),s);
 assert.ok(page.includes('{dict(locale).privacy.ga}'));
});
