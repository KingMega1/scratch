import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';import {createRequire}from'node:module';
const require=createRequire(import.meta.url);
function load(file,imports={}){const m={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:m,exports:m.exports,require:n=>imports[n]??require(n),console,process,fetch:globalThis.fetch,AbortSignal});return m.exports;}
const growth=load('src/lib/i18n/growth.ts');
const format={price:(n)=>n.toLocaleString('en-US')+' EGP'};
const mail=load('src/server/leads/email.ts',{'server-only':{},'@/lib/i18n/growth':growth,'@/lib/format':format});
const contract=load('src/lib/leads/contract.ts',{zod:require('zod')});
const answer={label:'Nissan <Magnite>',href:'/en/cars/nissan-magnite',price:{kind:'official',value:860000,min:null,max:null,modelYear:2027},brochure:{url:'https://example.org/b.pdf?a=1&b=2',issuer:null}};

test('answer email carries the same facts as the on-page answer, with absolute links',()=>{
 const m=mail.buildAnswerEmail(answer,'en','Sara','https://carindexed.com/');
 assert.equal(m.subject,'What we have on the Nissan <Magnite> | CarIndexed');
 assert.match(m.text,/Official price from 860,000 EGP \(model year 2027\)/);
 assert.match(m.text,/https:\/\/carindexed\.com\/en\/cars\/nissan-magnite/);
 assert.match(m.text,/https:\/\/example\.org\/b\.pdf/);
});
test('answer email HTML escapes names and car labels',()=>{
 const m=mail.buildAnswerEmail(answer,'ar','<script>x</script>','https://carindexed.com');
 assert.ok(!m.html.includes('<script>'));assert.ok(m.html.includes('&lt;script&gt;'));assert.ok(m.html.includes('dir="rtl"'));
 assert.ok(m.html.includes('a=1&amp;b=2'));
});
test('no sending key means no email is attempted',async()=>{
 const old=process.env.RESEND_API_KEY;delete process.env.RESEND_API_KEY;
 try{assert.equal(await mail.sendAnswerEmail('a@b.co',{subject:'s',text:'t',html:'h'}),false);}finally{if(old!==undefined)process.env.RESEND_API_KEY=old;}
});
test('consent: email consent is optional; previous consent version still accepted',()=>{
 const base={kind:'buyer',source:'car_page',locale:'en',car_id:'nissan-magnite',car_label:'Nissan Magnite',wants:['price'],name:'Test',phone:'01000000000',consent_contact:true,consent_dealer:false,page:'/en/cars/nissan-magnite'};
 assert.ok(contract.LeadInput.safeParse({...base,consent_version:contract.CONSENT_VERSION,consent_email:true,email:'a@b.co'}).success);
 assert.ok(contract.LeadInput.safeParse({...base,consent_version:'C1-2026-12-11'}).success);
 assert.ok(!contract.LeadInput.safeParse({...base,consent_version:'C0-old'}).success);
});
