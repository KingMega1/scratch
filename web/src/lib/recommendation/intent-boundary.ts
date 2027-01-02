/* P5 input boundary, not a change to the frozen P1 parser. Only explicit high-confidence phrases
   are overridden. Unknown intent remains a buyer question; the raw text remains private. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export type BuyerBrief = Record<string, any>;
export const normalizeBuyerText = (s: string) => s.toLowerCase().replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ً-ْـ]/g,'').replace(/[’‘]/g,"'").replace(/[،؛]/g,',').replace(/٪/g,'%').trim();
const EV = "(?:fully\\s+electric|pure(?:ly)?\\s+electric|battery[- ]electric|electric(?:\\s+(?:cars?|vehicles?))?|bevs?|evs?|(?:ال)?كهربا(?:ء|ئي(?:ه)?)?)(?![a-z0-9ء-ي])";
const P = "(?:petrol|gasoline|(?:ال)?بنزين)(?![a-z0-9ء-ي])";
const F = "(?:a |an |the |car |vehicle |عربيه |سياره |نوع )?";
const NEG = "(?:don'?t (?:want|need)|do not (?:want|need)|not want|no|without|مش (?:عايز|عاوز|محتاج|مطلوب)|من غير|بلاش|بدون)";
const ONLY = "(?:only|exclusively|just|فقط|وبس|بس)";
const HARD = "(?:must (?:be|have)|need only|only(?: want| need)?|exclusively|لازم|فقط|عايز بس)";
const test = (s: string,p: string) => new RegExp(p,'i').test(s);
const PT_EX = (s: string, t: string) => test(s,`${NEG}\\s+${F}(?:fully |pure |100% )?${t}(?=$|[\\s,.;!?])`);
const hardSuffix = (s:string,t:string) => test(s,`${t}\\s+(?:only|exclusively|فقط|وبس|بالكامل|100%)(?=$|[\\s,.;!?])|${t}\\s+بس(?=\\s*[,.;!?]?$)`);
const preference = (s:string,t:string) => test(s,`(?:prefer(?:s|red)?|love|like|ideally|would like|افضل|يفضل|بحب|احب|لو)\\s+(?:a |an |عربيه )?${t}`);
const certainty = (s:string) => /(?:not sure|unsure|undecided|مش متاكد|مش عارف)/.test(s);
const openEv=(s:string)=>test(s,`(?:open to|fine with|okay with|ok with|don'?t mind|no (?:problem|issue) with|معنديش مانع(?: في)?|ماعنديش مانع(?: في)?|معنديش مشكله(?: مع| في)?|مش مانع|مفتوح(?: ل)?|عادي)\\s+${F}${EV}`);
const unsureEv=(s:string)=>test(s,`(?:not sure|unsure|undecided|مش متاكد|مش عارف)\\s+(?:about |if |whether |من |في |عن )?${F}${EV}|${EV}\\s*[,;]?\\s*(?:but )?(?:not sure|unsure|undecided|مش متاكد|مش عارف)`);
const onlyException = (s:string,t:string) => test(s,`(?:مش (?:عايز|عاوز|محتاج)|ما(?:عنديش|فيش))\\s+غير\\s+${F}${t}`);
const seven = '(?:7\\s*[- ]?\\s*(?:seats?|seaters?|passengers?|people|ركاب|راكب|كراسي|كرسي|مقاعد|مقعد|افراد|اشخاص|شخص|نفر)|seven seats?|سبع(?:ه)? (?:كراسي|ركاب|مقاعد|اشخاص|افراد|نفر)|third row|3rd row|صف تالت|صف ثالث)';
const five = /(?:5\s*[- ]?\s*(?:seats?|seaters?|ركاب|كراسي|مقاعد|كفايه)|five seats?|خمس(?:ه)? كراسي|5 is enough)/;
export function adaptIntent(text: string, parsed: BuyerBrief, parsePart?: (s:string)=>BuyerBrief): BuyerBrief {
  const x=normalizeBuyerText(text), out={...parsed};
  const conflicts=new Set<string>(Array.isArray(out.intentConflicts)?out.intentConflicts:[]);
  const setPt=(pt: string|null)=>{ if(pt===null)delete out.pt;else out.pt=pt; };
  const evMention=test(x,EV), petrolMention=test(x,P);
  const noOnlyEv=onlyException(x,EV), noOnlyPetrol=onlyException(x,P);
  const excludeEv=PT_EX(x,EV) && !noOnlyEv, excludePetrol=PT_EX(x,P) && !noOnlyPetrol;
  const pos=x.replace(new RegExp(`${NEG}\\s+${F}(?:fully |pure |100% )?${EV}(?=$|[\\s,.;!?])`,'gi'),' ');
  const wantEv=evMention && (noOnlyEv || test(pos,`${HARD}\\s+${F}${EV}`) || hardSuffix(pos,EV) || test(pos,`(?:fully|purely|pure|100\\s*%)\\s+electric|كهربا(?:ء|ئيه)?\\s+(?:بالكامل|100%)`));
  const wantPetrol=petrolMention&&(noOnlyPetrol||test(x,`${HARD}\\s+${F}${P}`)||hardSuffix(x,P));
  const evSoft=preference(x,EV), petrolSoft=preference(x,P);
  const petrolOpen=/(?:petrol|gasoline)\s+(?:is\s+)?(?:ok(?:ay)?|fine|allowed)|بنزين\s+عادي/.test(x);
  const conditionalPetrol=evMention&&petrolMention&&test(x,`${EV}.{0,35}(?:بس|لكن|but)?\\s*(?:لو|if)\\s+(?:مفيش|مافيش|مش موجود|not available|none|no match|there (?:is|are) no).{0,35}${P}`);
  const ptConflict=(wantEv&&!evSoft&&!openEv(x)&&((wantPetrol&&!petrolSoft)||petrolOpen||excludeEv));
  // Explicit home charging, or the buyer's uncertainty; these are contextual checks, never a substitute for a fuel choice.
  const chargeMention=/(?:charg(?:e|er|ing)|شحن|شاحن)/.test(x), home=/(?:home|house|بيت|منزل|جراج)/.test(x);
  if(chargeMention&&home){
    if((/(?:\bif\b|لو)/.test(x)&&certainty(x))||/(?:not sure|مش متاكد|مش عارف).{0,30}(?:charg|شحن)/.test(x)) out.charging='uncertain';
    else if(/(?:no (?:home )?(?:charger|charging)|can't charge|cannot charge|unable to charge|مفيش شحن|مافيش شحن|معنديش شحن|مش هقدر اشحن|مش عندي شاحن)/.test(x)) out.charging='no_home';
    else if(/(?:can charge|have a (?:home )?charger|home charging available|بشحن|اقدر اشحن|عندي شاحن|عندي شحن)/.test(x)) out.charging='home';
  }
  if(conditionalPetrol&&!excludeEv&&!excludePetrol){setPt('bev');out.conditionalFallback='petrol';out.ptNo=(out.ptNo??[]).filter((p:string)=>p!=='ev'&&p!=='petrol');}
  else if(ptConflict){ conflicts.add('pt'); setPt(null); out.ptNo=[]; }
  else if((out.charging==='uncertain'&&certainty(x)&&!wantEv)||unsureEv(x)){ setPt(null);out.ptNo=(out.ptNo??[]).filter((p:string)=>p!=='ev'); }
  else if(openEv(x)&&!hardSuffix(x,EV)&&!test(pos,`${HARD}\\s+${F}${EV}`)){setPt('open');out.ptNo=(out.ptNo??[]).filter((p:string)=>p!=='ev');}
  else if(wantEv&&!excludeEv&&!evSoft){ setPt('bev');out.ptNo=(out.ptNo??[]).filter((p:string)=>p!=='ev'); }
  else if(excludeEv&&!/no (?:problem|issue)|not sure|unsure|معنديش مشكله|ماعنديش مشكله|مش متاكد|مش مانع/.test(x)){ setPt('no_ev');out.ptNo=[...new Set([...(out.ptNo??[]),'ev'])]; }
  else if(evSoft&&!excludeEv&&!unsureEv(x)&&!wantPetrol){ setPt('ev');out.ptNo=(out.ptNo??[]).filter((p:string)=>p!=='ev'); }
  else if(wantPetrol&&!excludePetrol&&!petrolSoft){setPt('petrol');out.ptNo=(out.ptNo??[]).filter((p:string)=>p!=='petrol');}
  // One negation can govern a coordinated list within a clause: "no EV or seven seats" / "مش عايز كهربا ولا سبع كراسي".
  // Stop at punctuation or a positive conjunction; never propagate a refusal into a new buyer requirement.
  const seatPhrase=`(?:a |the |عدد |عربيه |سياره )?(?:تشيل |تسع |تكفي |تستوعب |carry |seat |fit )?${seven}`;
  const negSeven=`${NEG}\\s+${seatPhrase}|${NEG}\\s+[^,.;!?]{1,65}?(?:\\s+ولا\\s+|\\s+nor\\s+|\\s+or\\s+)${seatPhrase}`;
  const sevenNegated=test(x,negSeven);
  if(sevenNegated){
    const positive=x.replace(new RegExp(negSeven,'gi'),' ');
    if(test(positive,`(?:must (?:have|need)|need|require|لازم|محتاج)\\s+${seven}`)||test(positive,`${seven}\\s+(?:mandatory|required|لازم)`)) { conflicts.add('seats');delete out.seats; }
    else { if(five.test(x))out.seats=5;else delete out.seats; }
  }
  // A direct request to carry seven people is seating evidence, not a model-wide grade assumption.
  if(!conflicts.has('seats')&&!sevenNegated&&test(x,`(?:لازم|محتاج|عايز|عاوز|تشيل|تسع|تكفي|تستوعب|carry|seat|fit|need|must have|require).{0,28}${seven}`))out.seats=7;
  // Only the explicitly coordinated list after "بس أو" is promoted, never all other preferred brands.
  const union=x.match(/(?:بس|فقط|only)\s+(?:او|or)\s+([^,.;!?]+)/);
  if(union&&out.brandsOnly?.length&&parsePart){const tail=parsePart(union[1]);const ids=tail.brandsPrefer??[];if(ids.length){out.brandsOnly=[...new Set([...out.brandsOnly,...ids])];out.brandsPrefer=(out.brandsPrefer??[]).filter((id:string)=>!ids.includes(id));}}
  if(/(?:لو\s+مش\s+(?:صيني|الصيني).{0,40}(?:افضل|احسن)|(?:يفضل|افضل)\s+مش\s+(?:صيني|الصيني))/.test(x))out.chinese='prefer_not';
  // If the buyer explicitly gives an approximate target and a separate ceiling, the ceiling wins.
  // This never invents an amount; the existing parser must identify a valid amount in the cap clause.
  if(parsePart){
    const capPrefix=/(?:maximum|max(?:imum)? budget|max|no more than|at most|up to|cap|سقف(?: المبلغ| الميزانيه| السعر)?|مستحيل (?:اعدي|اتعدي|ازيد عن)|اقصي(?: حاجه| حد| مبلغ)?|حدي الاقصي|مش اكتر من|مش هعدي|اخرها|لحد)\s+([^,;!?]+)/;
    const c=x.match(capPrefix), suffix=/(?:فوق كده لا|فوق كدا لا|اكثر من كده لا|اكتر من كده لا|مش اكتر من كده)\s*(?:$|[,.;!?])/.test(x);
    // Terminal 'بس' after an explicit budget amount limits it; after an approximation or as a conjunction it does not.
    const budgetOnly=/(?:ميزانيتي|ميزانيه|budget)\s+(?:is\s+)?((?:egp\s+)?(?:\d[\d.,]*\s*(?:[mk]|million|thousand|مليون|ملايين|الف)?|مليون|الف)(?:\s*و?(?:نص|ربع|تلت|ثلث))?(?:\s+(?:جنيه|egp))?)\s+(?:بس|only)\s*(?=$|[,.;!?])/.exec(x);
    if(c||suffix||budgetOnly){
      const cap=c?parsePart('budget maximum '+c[1]):budgetOnly?parsePart('budget maximum '+budgetOnly[1]):out;
      if(Number.isFinite(cap.budget)&&cap.budget>0){
        // Parse the explicit approximate target from the clause BEFORE the cap, never from the cap itself.
        const pre=c?x.slice(0,c.index):budgetOnly?x.slice(0,budgetOnly.index):'';
        const target=/(?:around|about|roughly|حوالي|في حدود|تقريبا)/.test(pre)?parsePart(pre).budget:null;
        if(Number.isFinite(target)&&target>0&&target<cap.budget)out.budgetTarget=target;
        out.budget=cap.budget;out.budgetMode='max';out.stretch=false;delete out.budgetMin;
      }
    }
  }
  if(conflicts.size){out.intentConflicts=[...conflicts];out.clarify=[...conflicts][0];}else{delete out.intentConflicts;delete out.clarify;}
  return out;
}
export function markComparison(text:string,b:BuyerBrief):BuyerBrief {
  const x=normalizeBuyerText(text);return (b.shortlist?.length??0)>=2&&/(?:\bcompare\b|\bvs\b|\bversus\b|مقارنه|قارن|ولا)/.test(x)?{...b,comparison:true}:b;
}
export function resolvedIntent(b:BuyerBrief,q:string):BuyerBrief {
  const out={...b};const rem=(Array.isArray(out.intentConflicts)?out.intentConflicts:[]).filter((v:string)=>v!==q);if(rem.length){out.intentConflicts=rem;out.clarify=rem[0];}else{delete out.intentConflicts;delete out.clarify;}
  if(q==='pt'&&b.clarify==='pt')out.ptNo=[];if(q==='pt'&&out.pt!=='bev')delete out.conditionalFallback; return out;
}
