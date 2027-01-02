import 'server-only';
import { selectedBinding, release, type Dataset, type Transport } from '../p1/release';
import { vehicles, p1DisplaySlug } from '../vehicles/read-model';
import { log } from '../http/guard';
import { RESEARCH_ONLY_P1_IDS } from '@/lib/vehicles/egypt-presence';
import { guardPower } from './power-guard';
import { guardPowertrainLabel } from './powertrain-label-guard';
import { createHash } from 'node:crypto';
import verifiedPt from '@data/registry/verified-powertrains.json';
import type { ResultPhoto } from '@/lib/vehicles/types';
import type { PtIndex } from '@/lib/vehicles/verified-powertrain';
import { BEV_PT, bevDataset, bevModelIds, engineBrief, isBevBrief } from '@/lib/recommendation/bev-dataset';
import { bevCopy } from '@/lib/recommendation/bev-copy';
import { adaptIntent, markComparison, resolvedIntent } from '@/lib/recommendation/intent-boundary';
import { strictSevenDataset, STRICT_SEAT_POLICY } from '@/lib/recommendation/seat-dataset';
import catalogueServing from '@data/registry/catalogue-serving.release.json';
import verifiedGradeSeats from '@data/registry/verified-grade-seats.scope.json';

/* Find My Car service: drives the P1 transport (P1-RELEASE-T1) exactly as P5-INTEGRATION.md §3 describes.
   P5's explicitly scoped input boundary corrects unambiguous buyer intent, adaptive questions and hard verified grade eligibility. The released P1 bytes, record, canonical dataset and ranking function remain unmodified; rank only over the vetted derived scope.
   The answer/edit/relax patches below are the released app.js UI patches (P1-INTEGRATION §3: "same patches as the
   released UI"); the source line is cited next to each.
   Privacy (§6): the brief holds the buyer's own text; it is returned only to the same buyer in a response body and
   never logged, put in a URL or sent to analytics. ci.reco.v1 is checked for leaks before it leaves the server. */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Brief = Record<string, any>;
export type Locale = 'en' | 'ar';
export class FmcError extends Error { constructor(public code: string, public status = 400) { super(code); } }

function bound(): { T: Transport; ds: Dataset } {
  const r = release();
  if (!r.ok) throw new FmcError('release_unavailable', 503);
  return { T: r.T, ds: egyptDs(r.ds) };
}

/* Research-only global EVs (lib/vehicles/egypt-presence.ts) are removed from the universe the engine sees, so they are never
   recommended, named by the parser or counted. The released P1 dataset file and its hash are untouched; this is a derived view. */
let egyptFor: Dataset | null = null, egyptOut: Dataset | null = null;
function egyptDs(ds: Dataset): Dataset {
  if (egyptFor === ds && egyptOut) return egyptOut;
  const models = ds.U.models.filter((m: any) => !RESEARCH_ONLY_P1_IDS.has(m.id));
  egyptFor = ds; egyptOut = { ...ds, U: { ...ds.U, models } };
  return egyptOut;
}

// One presenter (released app/present.js) for UI pieces the transport does not wrap (question copy, names).
let pr: any = null;
function presenter(locale: Locale) {
  const { T, ds } = bound();
  pr ??= T._internals.Present.create(ds.U, T._internals.E, T._internals.I);
  pr.setLang(locale);
  return withBevCopy(pr, locale);
}
const S = (locale: Locale) => presenter(locale).S;

/* ---------- Fully electric (EV): P5-owned filter over the released engine (see lib/recommendation/bev-dataset.ts) ---------- */
const PT_INDEX = (verifiedPt as unknown as { models: PtIndex }).models;
// The released presenter's copy has no fully-electric answer; it is added once per language (idempotent), never replacing P1 text.
function withBevCopy(pr: any, locale: Locale) {
  const c = bevCopy(locale), S0 = pr.S;
  if (S0?.q?.pt?.o && !S0.q.pt.o[BEV_PT]) S0.q.pt.o = { ...S0.q.pt.o, [BEV_PT]: [c.option, c.optionSub] };
  if (S0?.pt_v && !S0.pt_v[BEV_PT]) S0.pt_v = { ...S0.pt_v, [BEV_PT]: c.summary };
  return pr;
}

/* ---------- brief guard: shape only (the engine owns meaning) ---------- */
const MAX_BRIEF = 12_000;
export function checkBrief(b: unknown): Brief {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new FmcError('invalid_brief');
  if (JSON.stringify(b).length > MAX_BRIEF) throw new FmcError('invalid_brief');
  return b as Brief;
}
const checkAsked = (a: unknown): string[] => {
  if (!Array.isArray(a) || a.length > 16 || a.some(x => typeof x !== 'string' || x.length > 16)) throw new FmcError('invalid_brief');
  return a as string[];
};
const PATHS = ['text', 'guided', 'shared'];
const legacy = () => selectedBinding().record === 'P1-RELEASE-U12-CEO3-R5';
function rankScope(b:Brief, ds:Dataset, T:Transport):Dataset {
  // BEV classification sees every current grade before narrowing by seats, avoiding a singleton fallback.
  const power = isBevBrief(b) ? bevDataset(ds, PT_INDEX) : ds;
  const binding=selectedBinding(), p2Pin='p2_serving_sha256' in binding?binding.p2_serving_sha256:undefined;
  return !legacy() && b.seats === 7 ? strictSevenDataset(power, catalogueServing, T._internals.E.currentTrims, verifiedGradeSeats, p2Pin) : power;
}
function interpretation(b:Brief, locale:Locale) {
  const ar=locale==='ar';
  return { constraints:{ budget:b.budget??null, budgetMode:b.budgetMode??null, stretch:b.stretch===true, fullyElectricOnly:isBevBrief(b), seats:b.seats===7?7:null,
    body:b.body??[], brandOnly:b.brandsOnly??[], brandExclude:b.brandsExclude??[], powertrainExclude:b.ptNo??[] },
    preferences:{ targetBudget:Number.isFinite(b.budgetTarget)&&b.budgetTarget>0&&b.budgetTarget<b.budget?b.budgetTarget:null, powertrain:['ev','hybrid'].includes(b.pt)?b.pt:null, brand:b.brandsPrefer??[], chinese:b.chinese==='prefer_not'?'prefer_not':null, priorities:b.priorities??[], usage:b.usage??null },
    conditionalFallback:b.pt==='bev'&&b.conditionalFallback==='petrol'?'petrol':null, charging:['home','no_home','uncertain'].includes(b.charging)?b.charging:null, comparison:b.comparison===true,
    unresolved:(Array.isArray(b.intentConflicts)?b.intentConflicts:[]).filter((x:string)=>['pt','seats'].includes(x)),
    seatPolicy:b.seats===7&&!legacy()?STRICT_SEAT_POLICY:null,
    seatScope:b.seats===7?(ar?'نسخ 7 مقاعد مؤكدة من الفئة والسعر الحالي فقط؛ غير المؤكد مش محسوب.':'Only current priced versions explicitly verified for 7 seats; unknown grades are not counted.'):null };
}
function adaptiveQuestion(b:Brief, asked:string[], path:string, T:Transport, ds:Dataset):string|null {
  if(legacy())return T.nextQuestion(b,asked,ds,{path});
  const nb=T.normalize(b,ds), E=T._internals.E;
  if (b.clarify && ['pt','seats'].includes(b.clarify)) return b.clarify;
  if (!(nb.budget>0)&&!asked.includes('budget')) return 'budget';
  // Explicit, sufficiently identified named comparisons do not force unrelated discovery questions.
  if (b.comparison===true && (nb.shortlist??[]).length>=2 && nb.budget>0) return null;
  const outcome=(v:Brief)=>{const k={...nb,...v};const scope=rankScope(k,ds,T);const r=E.recommend(scope.U,isBevBrief(k)?engineBrief(k):k);return r.hero?[r.hero.id,...r.alts.map((a:any)=>a.id)].join('|'):'none';};
  const material=(variants:Brief[])=>new Set(variants.map(outcome)).size>1;
  if ((nb.aspiration??[]).length&&!nb.attraction&&!asked.includes('attraction')) return 'attraction';
  if (!(nb.body??[]).length&&!nb.bodyAny&&nb.seats!==7&&!asked.includes('body')&&material([{body:null,bodyAny:true},{body:['suv']},{body:['sedan']},{body:['hatch']},{body:['mpv']},{body:['pickup']}])) return 'body';
  const bodyAllows7=!(nb.body??[]).length||nb.body.some((v:string)=>['suv','mpv'].includes(v));
  if (nb.seats==null&&!asked.includes('seats')&&bodyAllows7&&(path==='guided'||(nb.who??[]).some((x:string)=>['kids','family','parents','wife','husband'].includes(x)))&&material([{seats:5},{seats:7}])) return 'seats';
  if (nb.offroad&&nb.drive4==null&&!asked.includes('drive')&&material([{drive4:false},{drive4:true}]))return 'drive';
  const scope=rankScope(nb,ds,T), engine=isBevBrief(nb)?engineBrief(nb):nb;
  const q=E.nextQuestion(scope.U,engine,asked);
  // The frozen P1 question generator does not include strict BEV in pt variants. Test it here on verified data.
  if(!nb.pt&&!asked.includes('pt')&&material([{pt:'open'},{pt:'no_ev'},{pt:'bev'},{pt:'hybrid'}])&&(!q||q==='pt'))return 'pt';
  return q??null;
}


/* ---------- consultation ---------- */
function describeQ(id: string, brief: Brief, asked: string[], path: string, locale: Locale) {
  const P = presenter(locale), s = P.S, D = s.q[id], nb = P.norm(brief), step = asked.length + 1;
  // verbatim behaviour of app.js renderQ (title fn for aspiration, seats hint, heard chips)
  let title = typeof D.t === 'function' ? D.t(P.nm(nb.aspiration[0]) + (nb.aspiration.length > 1 ? ` / ${P.nmShort(nb.aspiration[1])}` : '')) : D.t;
  let hint = D.h;
  if(brief.clarify===id){title=locale==='ar'?(id==='pt'?'محتاجين نأكد نوع الموتور':'محتاجين نأكد عدد المقاعد'):(id==='pt'?'Which powertrain do you actually need?':'How many seats do you actually need?');hint=locale==='ar'?'فهمنا طلبين متعارضين. اختار اللي تقصده.':'We heard conflicting requirements. Please choose what you mean.';}
  if (id === 'seats') {
    const five = (nb.shortlist || []).filter((x: string) => P.byId[x] && P.byId[x].seats && Math.max(...P.byId[x].seats) < 7);
    if (five.length) hint = s.seats_named({ cars: P.joinList(five.map(P.nm)) });
  }
  const heard = step > 1 || path === 'text' ? P.summaryRows(nb).filter((r: any) => r.key !== 'notes').map((r: any) => r.value as string) : [];
  const { P: Parser } = bound().T._internals;
  const opts = D.o ? Object.entries(D.o as Record<string, [string, string]>).map(([v, [t, sub]]) => ({ v, t, s: sub, scored: Parser.SCORED.includes(v) })) : [];
  return {
    id, step, step_label: s.step(step), title, hint: hint ?? '', heard, options: opts,
    kind: id === 'budget' ? 'budget' : id === 'more' ? 'text' : id === 'priorities' ? 'multi' : 'single',
    placeholder: D.ph ?? null,
    budget: id === 'budget' ? { value: nb.budget || 1500000, mode: nb.budgetMode === 'max' ? 'max' : 'around', stretch: !!nb.stretch } : null,
  };
}

function advance(brief: Brief, asked: string[], path: string, locale: Locale) {
  const { T, ds } = bound();
  const q = adaptiveQuestion(brief, asked, path, T, ds);
  if (q) return { view: 'q' as const, brief, asked, path, q: describeQ(q, brief, asked, path, locale), interpretation:interpretation(T.normalize(brief,ds),locale) };
  const nb = T.normalize(brief, ds);
  return { view: 'summary' as const, brief: nb, asked, path, rows: summaryRows(T,nb,ds,locale), interpretation:interpretation(nb,locale) };
}

export function start(path: string, text: string | null, locale: Locale) {
  const { T, ds } = bound();
  if (path === 'text') {
    if (!text || !text.trim() || text.length > 1000) throw new FmcError('invalid_brief');
    const raw=T.understand(text.trim(), ds, { locale });
    if(legacy()) return advance(raw, [], 'text', locale);
    const b=adaptIntent(text.trim(),raw,s=>T._internals.P.parse(s,ds.U.models));
    const cmp=markComparison(text.trim(),T.normalize(b,ds)); if(cmp.comparison)b.comparison=true;
    return advance(b, [], 'text', locale);
  }
  if (path === 'guided') return advance({}, [], 'guided', locale);
  throw new FmcError('invalid_brief');
}

export function answer(briefIn: unknown, askedIn: unknown, path: string, q: string, value: unknown, locale: Locale) {
  const brief = checkBrief(briefIn), asked = checkAsked(askedIn);
  if (!PATHS.includes(path)) throw new FmcError('invalid_brief');
  const { T, ds } = bound();
  const P = presenter(locale), Parser = T._internals.P, D = P.S.q[q];
  if (!D || (asked.includes(q)&&brief.clarify!==q)) throw new FmcError('invalid_answer');
  if (q === 'budget') { // app.js readBudget + wireBudget clamp
    const v = value as { budget?: unknown; mode?: unknown; stretch?: unknown };
    const n = Number(v?.budget);
    if (!Number.isFinite(n) || n < 300000 || n > 20000000 || !['around', 'max'].includes(String(v?.mode))) throw new FmcError('invalid_answer');
    const mode = String(v.mode);
    return advance({ ...brief, budget: n, budgetMode: mode, stretch: mode === 'max' && v.stretch === true, budgetMin: null, budgetFrom: null, budgetTarget:null }, [...asked, q], path, locale);
  }
  if (q === 'more') { // app.js renderQ 'more' done()
    const text = typeof value === 'string' ? value.trim().slice(0, 1000) : '';
    if (!text) return advance(brief, [...asked, q], path, locale);
    const p = Parser.parse(text, ds.U.models);
    const merged = P.merge(brief, p); merged.notes = text;
    const b=legacy()?merged:adaptIntent(text,merged,s=>Parser.parse(s,ds.U.models));
    return advance(b, [...asked, q], path, locale);
  }
  if (q === 'priorities') { // app.js renderQ 'priorities' done(): up to 3
    const v = Array.isArray(value) ? value.filter(x => typeof x === 'string' && x in D.o) as string[] : [];
    if (v.length > 3) throw new FmcError('invalid_answer');
    if (!v.length) return advance(brief, [...asked, q], path, locale);
    return advance({ ...brief, priorities: v.filter(x => Parser.SCORED.includes(x)), checks: [...new Set([...(brief.checks || []), ...v.filter(x => !Parser.SCORED.includes(x))])] }, [...asked, q], path, locale);
  }
  const v = String(value);
  if (!D.o || !(v in D.o)) throw new FmcError('invalid_answer');
  const patch = ({ // app.js renderQ option patch table, verbatim
    body: v === 'any' ? { body: null, bodyAny: true, bodyImplied: false } : { body: v === 'suv_pickup' ? ['suv', 'pickup'] : [v], bodyAny: false, bodyImplied: false },
    seats: { seats: v === 'seven' ? 7 : 5 },
    drive: { drive4: v === 'yes' },
    attraction: v === 'design' ? { attraction: v, checks: [...new Set([...(brief.checks || []), 'design'])] } : { attraction: v },
    pt: { pt: v }, chinese: { chinese: v }, usage: { usage: v }, size: { sizePref: v },
  } as Record<string, Brief>)[q];
  if (!patch) throw new FmcError('invalid_answer');
  const next=legacy()?{...brief,...patch}:resolvedIntent({...brief,...patch},q);
  if(!legacy()&&q==='pt'&&(v==='open'||v==='bev'))next.ptNo=[];
  return advance(next, [...new Set([...asked,q])], path, locale);
}

function summaryRows(T:Transport,nb:Brief,ds:Dataset,locale:Locale){
  const rows=T.summary(nb,ds,{locale});
  if(!legacy()&&Number.isFinite(nb.budgetTarget)&&nb.budgetTarget>0&&nb.budgetTarget<nb.budget){const ar=locale==='ar';const v=ar?`${nb.budgetTarget.toLocaleString('en-US')} جنيه`:`EGP ${nb.budgetTarget.toLocaleString('en-US')}`;rows.push({key:'budget_target',label:ar?'السعر اللي تستهدفه':'Preferred budget target',value:{text:v,html:v}});}
  if(!legacy()&&['home','no_home','uncertain'].includes(nb.charging)){const ar=locale==='ar';const value=({home:ar?'متاح في البيت':'Available at home',no_home:ar?'مش متاح في البيت':'Unavailable at home',uncertain:ar?'لسه مش متأكد':'Not confirmed yet'} as Record<string,string>)[nb.charging];rows.push({key:'charging',label:ar?'الشحن':'Charging',value:{text:value,html:value}});}
  if(!legacy()&&nb.pt==='bev'&&nb.conditionalFallback==='petrol'){const ar=locale==='ar';const v=ar?'كهربا أولا؛ بنزين فقط لو مفيش اختيار مناسب وبعد موافقتك.':'Electric first; petrol only if there is no suitable match and you explicitly opt in.';rows.push({key:'conditional_fallback',label:ar?'البديل المشروط':'Conditional fallback',value:{text:v,html:v}});}
  return rows;
}
export function summaryOf(briefIn: unknown, locale: Locale) {
  const { T, ds } = bound();
  const nb = T.normalize(checkBrief(briefIn), ds);
  return { view: 'summary' as const, brief: nb, rows: summaryRows(T,nb,ds,locale), interpretation:interpretation(nb,locale) };
}

/* ---------- edit (app.js renderEdit) ---------- */
export function editForm(briefIn: unknown, locale: Locale) {
  const b = checkBrief(briefIn), P = presenter(locale), s = P.S, Q = s.q;
  const o = (k: string) => Object.entries(Q[k].o as Record<string, [string, string]>).map(([v, x]) => ({ v, t: x[0] }));
  return {
    budget: { value: b.budget || 1500000, mode: b.budgetMode === 'max' ? 'max' : 'around', stretch: !!b.stretch },
    groups: [
      { key: 'body', label: s.s_rows.body, multi: true, options: o('body').filter(x => x.v !== 'suv_pickup'), sel: b.body && b.body.length ? b.body : ['any'] },
      { key: 'seats', label: s.s_rows.seats, multi: false, options: [{ v: '5', t: s.s_seats[5] }, { v: '7', t: s.s_seats[7] }], sel: [String(b.seats || '')] },
      { key: 'size', label: s.s_rows.size, multi: false, options: o('size'), sel: [b.sizePref || ''] },
      { key: 'pt', label: s.s_rows.pt, multi: false, options: o('pt'), sel: [b.pt || ''] },
      { key: 'chinese', label: s.s_rows.chinese, multi: false, options: o('chinese'), sel: [b.chinese || ''] },
      { key: 'usage', label: s.s_rows.usage, multi: false, options: o('usage'), sel: [b.usage || ''] },
      { key: 'prio', label: s.s_rows.priorities, multi: true, full: true, options: o('priorities'), sel: [...(b.priorities || []), ...(b.checks || [])] },
      ...((b.aspiration || []).length ? [{ key: 'attr', label: `${s.s_rows.aspiration}: ${P.joinList(b.aspiration.map(P.nm))}`, multi: false, full: true, options: o('attraction'), sel: [b.attraction || ''] }] : []),
    ],
    only: (b.brandsOnly || []).map((id: string) => ({ id, html: P.brandName(id) })),
    excl: (b.brandsExclude || []).map((id: string) => ({ id, html: P.brandName(id) })),
    unresolved: (b.unresolved || []).map((u: any) => String(u.text)),
    cars: [...(b.shortlist || []), ...(b.aspiration || []), ...(b.reference || [])].filter((id: string) => P.byId[id]).map((id: string) => ({ id, html: P.nm(id), label: s.e_remove(P.byId[id].brand + ' ' + P.byId[id].model) })),
    ...(!legacy()?{interpretationEdit:{brandsPrefer:(b.brandsPrefer??[]).map((id:string)=>({id,html:P.brandName(id)})),powertrainExclude:(b.ptNo??[]).filter((id:string)=>['petrol','hybrid','ev'].includes(id)),charging:interpretation(b,locale).charging,targetBudget:interpretation(b,locale).preferences.targetBudget}}:{}),
  };
}

// "Only these" / "Leave out" box and "add a car" box: the released parser reads names, nothing else (app.js addBrands/addCar)
export function parseNames(kind: 'brand' | 'car', text: unknown, locale: Locale) {
  if (typeof text !== 'string' || text.length > 200) throw new FmcError('invalid_brief');
  const { T, ds } = bound(); const P = presenter(locale);
  const p = T._internals.P.parse(text, ds.U.models);
  if (kind === 'brand') {
    const ids = [...new Set([...(p.brandsPrefer || []), ...(p.brandsOnly || []), ...(p.brandsExclude || []), ...(p.unresolved || []).map((u: any) => u.brand).filter(Boolean)])] as string[];
    return ids.map(id => ({ id, html: P.brandName(id) }));
  }
  return (p.mentions || []).map((x: any) => ({ id: x.id as string, html: P.nm(x.id), label: P.S.e_remove(P.byId[x.id].brand + ' ' + P.byId[x.id].model) }));
}

export function saveEdit(briefIn: unknown, e: any, locale: Locale) {
  const b = checkBrief(briefIn), P = presenter(locale), Parser = bound().T._internals.P;
  const arr = (x: unknown) => (Array.isArray(x) ? x.filter(v => typeof v === 'string').slice(0, 20) as string[] : []);
  const sel = (k: string) => arr(e?.sel?.[k]);
  const n = Number(e?.budget?.value), mode = e?.budget?.mode === 'max' ? 'max' : 'around';
  if (!Number.isFinite(n) || n < 300000 || n > 20000000) throw new FmcError('invalid_answer');
  // app.js renderEdit save handler, verbatim order
  const nb: Brief = { ...b, budget: n, budgetMode: mode, stretch: mode === 'max' && e?.budget?.stretch === true, budgetMin: null, budgetFrom: null };
  if(e?.budget?.changed===true||n!==b.budget||mode!==b.budgetMode)delete nb.budgetTarget;
  const body = sel('body');
  nb.body = body.includes('any') || !body.length ? null : body; nb.bodyAny = !nb.body; nb.bodyImplied = false;
  nb.seats = sel('seats')[0] ? +sel('seats')[0] : null;
  nb.sizePref = sel('size')[0] || null;
  nb.pt = sel('pt')[0] || null; nb.chinese = sel('chinese')[0] || null; nb.usage = sel('usage')[0] || null;
  const prr = sel('prio'); nb.priorities = prr.filter(x => Parser.SCORED.includes(x)); nb.checks = prr.filter(x => !Parser.SCORED.includes(x));
  if ((b.aspiration || []).length) nb.attraction = sel('attr')[0] || null;
  const keep = new Set(arr(e?.cars));
  const fromBrief = (k: string) => (b[k] || []).filter((id: string) => keep.has(id));
  const added = arr(e?.addCars).filter(id => P.byId[id] && ![...(b.shortlist || []), ...(b.aspiration || []), ...(b.reference || [])].includes(id));
  Object.assign(nb, { shortlist: [...fromBrief('shortlist'), ...added], aspiration: fromBrief('aspiration'), reference: fromBrief('reference') });
  nb.brandsOnly = arr(e?.only); nb.brandsExclude = arr(e?.excl);
  const keepUn = new Set(arr(e?.unresolved));
  nb.unresolved = (b.unresolved || []).filter((u: any) => keepUn.has(String(u.text)));
  if (nb.pt === 'open') nb.ptNo = [];
  const { T, ds } = bound();
  if(!legacy()){
    // Explicit revised powertrain selection supersedes an incompatible old exclusion; unrelated edits preserve it.
    if(nb.pt!==b.pt){const p=nb.pt==='bev'?'ev':nb.pt;if(p&&p!=='open')nb.ptNo=(Array.isArray(nb.ptNo)?nb.ptNo:[]).filter((v:string)=>v!==p);}
    if(e?.interpretation&&typeof e.interpretation==='object'){
      const i=e.interpretation, brands=new Set(ds.U.models.map((m:any)=>m.brand_id));
      if('brandsPrefer' in i){if(!Array.isArray(i.brandsPrefer)||i.brandsPrefer.some((x:unknown)=>typeof x!=='string'||!brands.has(x)))throw new FmcError('invalid_answer');nb.brandsPrefer=[...new Set(i.brandsPrefer)];}
      if('powertrainExclude' in i){if(!Array.isArray(i.powertrainExclude)||i.powertrainExclude.some((x:unknown)=>!['ev','hybrid','petrol'].includes(String(x))))throw new FmcError('invalid_answer');nb.ptNo=[...new Set(i.powertrainExclude)];}
      if('charging' in i){if(i.charging!==null&&!['home','no_home','uncertain'].includes(i.charging))throw new FmcError('invalid_answer');nb.charging=i.charging;}
      if('targetBudget' in i){if(i.targetBudget!==null&&(!Number.isFinite(i.targetBudget)||i.targetBudget<=0||i.targetBudget>nb.budget))throw new FmcError('invalid_answer');nb.budgetTarget=i.targetBudget;}
    }
  }
  // Keep a parsed range when this edit changes other preferences only.
  if (b.budgetMode === 'range' && e?.budget?.changed !== true && n === b.budget && mode === 'around') {
    nb.budgetMode = b.budgetMode; nb.budgetMin = b.budgetMin;
  }
  // Replacement edits must use T1.2; mergeAnswer is only for additive question answers.
  let out = T.editBrief ? T.editBrief(b, nb, ds) : P.renorm(nb);
  if(!legacy()){
    if(Array.isArray(e?.sel?.pt))out=resolvedIntent(out,'pt');if(Array.isArray(e?.sel?.seats))out=resolvedIntent(out,'seats');
    const chosen=out.pt==='bev'?'ev':out.pt;if(['ev','hybrid','petrol'].includes(chosen)&&(out.ptNo??[]).includes(chosen)){out.intentConflicts=[...new Set([...(out.intentConflicts??[]),'pt'])];out.clarify='pt';return advance(out,[],'text',locale);}
    if((out.shortlist??[]).length<2)delete out.comparison;
  }
  if (!nb.body) { out.body = null; out.bodyAny = true; out.bodyImplied = false; }
  return summaryOf(out, locale);
}

/* ---------- result ---------- */
const SHARE_KEYS = new Set(['drive4', 'offroad', 'sizePref', 'brandsOnly', 'ptNo', 'budget', 'budgetMin', 'budgetMode', 'stretch', 'budgetFrom', 'body', 'bodyAny', 'bodyImplied', 'notBody', 'seats', 'who', 'usage', 'pt', 'chinese', 'priorities', 'checks',
  'brandsPrefer', 'brandsExclude', 'shortlist', 'reference', 'aspiration', 'attraction', 'avoid']);

// §5 + §6 guards on every result. Throws: the route refuses to serve instead of serving an unverified or leaky result.
export function guardResult(r: any, brief: Brief, locale: Locale) {
  const BOUND = selectedBinding();
  if (r?.schema !== BOUND.schema || r.engine_version !== BOUND.engine_version || r.transport_version !== BOUND.transport_version ||
      r.universe_version !== BOUND.universe_version || r.dataset?.sha256 !== BOUND.dataset_content_sha256 || r.dataset?.id !== BOUND.dataset_id ||
      r.locale !== locale || !/^cr1_[0-9a-f]{32}$/.test(r.result_id)) throw new FmcError('release_version_mismatch', 500);
  if (Object.keys(r.share?.brief || {}).some(k => !SHARE_KEYS.has(k))) throw new FmcError('privacy_guard', 500);
  const priv = [brief.text, brief.notes, ...(brief.unresolved || []).map((u: any) => u?.text)].filter((x): x is string => typeof x === 'string' && x.trim().length >= 4);
  const blob = JSON.stringify(r);
  if (priv.some(x => blob.includes(JSON.stringify(x).slice(1, -1)))) throw new FmcError('privacy_guard', 500);
}

/* Website browse projection (24 models) vs P1 universe (283). The result is never filtered or reordered here;
   only P5's own downstream links are attached when the car has a page in the projection (P5-INTEGRATION §8). */
/* Audited display-only mapping from a P1 id to a site car page: only when the names agree; P2 canonical promotion remains separate. */
export function siteSlugFor(id: string, locale: Locale): string | null {
  const key = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const slug = p1DisplaySlug(id), car = slug ? vehicles().get(slug) : null, m = presenter(locale).byId[id];
  return slug && car && m?.u === true && key(`${car.brand.en} ${car.model.en}`) === key(`${m.brand} ${m.model}`) ? slug : null;
}
export function websiteLinks(r: any): Record<string, string | null> {
  const ids = new Set<string>([r.hero?.id, ...(r.alternatives || []).map((a: any) => a.id), r.less?.id, ...(r.no_match?.nearest_above || []).map((x: any) => x.id)].filter(Boolean));
  const out: Record<string, string | null> = {};
  for (const id of ids) out[id] = siteSlugFor(id, r.locale);
  return out;
}

/* P2-accepted, same-origin photo for each result car that has a website page (same audited mapping as websiteLinks).
   P1's own dataset photos (external, not P2-accepted) are never shown; the result object itself is untouched. */
export function resultPhotos(website: Record<string, string | null>, locale: Locale): Record<string, ResultPhoto | null> {
  const V = vehicles(), out: Record<string, ResultPhoto | null> = {};
  for (const [id, slug] of Object.entries(website)) {
    const car = slug ? V.get(slug) : undefined, img = car?.image;
    const alt = car ? (locale === 'ar' ? `${car.brand.ar ?? car.brand.en} ${car.model.ar ?? car.model.en}` : `${car.brand.en} ${car.model.en}`) : '';
    out[id] = img && img.src.startsWith('/media/') ? { src: img.src, alt: img.alt?.[locale] ?? alt,
      ...(img.fit ? { fit: img.fit } : {}), ...(img.scope ? { scope: img.scope, attribution: img.attribution } : {}),
      ...(img.scope === 'model_local' ? { credit: img.credit, sourcePage: img.sourcePage, ...(img.variantNote ? { variantNote: img.variantNote } : {}) } : {}) } : null;
  }
  return out;
}

export function execute(briefIn: unknown, locale: Locale) {
  const { T, ds } = bound();
  const nb = T.normalize(checkBrief(briefIn), ds); // mandatory: normalize() before execute() (P5-INTEGRATION §3)
  if(!legacy()&&nb.clarify)throw new FmcError('invalid_answer');
  const bev = isBevBrief(nb);
  const scope = rankScope(nb,ds,T);
  // Fully electric only: the engine runs on the verified-BEV view of the SAME released dataset with its own hard powertrain
  // exclusion; the buyer's brief, share token, brief bar and result id are then restated from the buyer's own brief (pt 'bev').
  const r = bev ? executeBev(T, ds, nb, locale, scope) : T.execute(nb, scope, { locale });
  // A derived strict-seat scope is a documented boundary policy revision, not a new P1 dataset.
  // Include it in the result identity so a corrected outcome cannot be conflated with the old model-wide one.
  if(!legacy()&&nb.seats===7)r.result_id='cr1_'+createHash('sha256').update(JSON.stringify([r.schema,r.engine_version,ds.sha256,locale,r.share.r,STRICT_SEAT_POLICY])).digest('hex').slice(0,32);
  guardResult(r, nb, locale);
  // §5 audit set; share.r carries SHARE_KEYS only (no free text / PII).
  log('reco_result', { result_id: r.result_id, engine_version: r.engine_version, universe_version: r.universe_version, dataset_sha256: r.dataset.sha256,
    transport_version: r.transport_version, locale: r.locale, share_r: r.share.r, mode: r.mode, ...(nb.seats===7&&!legacy()?{eligibility_policy:STRICT_SEAT_POLICY}:{}) });
  const website = websiteLinks(r);
  // P5 display guard: model-level hp is shown only when verified for the exact displayed version(s) (power-guard.ts); the released P1 code is untouched.
  const fallbackOffer=!legacy()&&nb.pt==='bev'&&nb.conditionalFallback==='petrol'&&!r.hero&&!(r.alternatives??[]).length?{kind:'fix' as const,key:'conditional',label:locale==='ar'?'شوف بدائل بنزين بنفس الميزانية':'Show petrol alternatives within the same budget'}:null;
  return { view: 'result' as const, brief: nb, fallbackOffer, result: labelGuarded(guardPower(r, ds.U.models)), website, photos: resultPhotos(website, locale), interpretation:interpretation(nb,locale) };
}

// P5 display guard: REEV models are labelled REEV, not P1's plug-in label (powertrain-label-guard.ts). The isolated R5 compatibility fixture serves the exact R5 output, so it is not relabelled.
const labelGuarded = (r: any) => (selectedBinding().record === 'P1-RELEASE-U12-CEO3-R5' ? r : guardPowertrainLabel(r, PT_INDEX));

function executeBev(T: Transport, ds: Dataset, nb: Brief, locale: Locale, scope:Dataset) {
  const P = presenter(locale);
  const r = T.execute(engineBrief(nb), scope, { locale });
  const token = P.enc(P.slim(nb));
  r.share = { r: token, brief: P.slim(nb) };
  r.result_id = 'cr1_' + createHash('sha256').update(JSON.stringify([r.schema, r.engine_version, ds.sha256, locale, token])).digest('hex').slice(0, 32);
  r.brief_bar = P.summaryRows(nb).filter((x: any) => !['budget', 'notes', 'unresolved'].includes(x.key))
    .map((x: any) => ({ key: x.key, label: x.label, value: { html: x.value, text: String(x.value).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() } }));
  const empty = !r.hero;
  // Count of cars that would fit if the powertrain choice were opened (same brief, nothing else changed): a choice the buyer makes, never applied here.
  const openBrief={...nb,pt:'open',ptNo:[]};
  const open = empty ? T._internals.E.count(rankScope(openBrief,ds,T).U, openBrief) as number : null;
  r.p5_bev = { only: true, empty, verified_models: bevModelIds(ds as any, PT_INDEX).length, open_n: open };
  return r;
}

export function executeShared(token: unknown, locale: Locale) {
  if (typeof token !== 'string' || token.length > 4000 || !/^[A-Za-z0-9_-]+$/.test(token)) throw new FmcError('invalid_share');
  const { T, ds } = bound();
  let b: Brief;
  try { b = T.decodeShare(token, ds); } catch { throw new FmcError('invalid_share'); }
  if (!b || typeof b !== 'object' || Object.keys(b).some(k => !SHARE_KEYS.has(k))) throw new FmcError('invalid_share');
  return execute(b, locale);
}

// Result-screen actions (app.js wireResultBar budget +/-, no-match data-fix, conflict data-relax): brief changes, then execute.
export function adjust(briefIn: unknown, action: { kind: string; key?: string; to?: unknown; dir?: unknown }, locale: Locale) {
  const b = checkBrief(briefIn), { T, ds } = bound(), P = presenter(locale), E = T._internals.E;
  if(action.kind==='fix'&&action.key==='conditional'){
    if(legacy()||b.pt!=='bev'||b.conditionalFallback!=='petrol')throw new FmcError('invalid_answer');
    const prior=execute(b,locale);if(!prior.fallbackOffer)throw new FmcError('invalid_answer');
    const nb={...b,pt:'petrol',ptNo:(b.ptNo??[]).filter((v:string)=>v!=='petrol'),conditionalFallback:null};return execute(nb,locale);
  }
  if (action.kind === 'budget') {
    const dir = action.dir === 1 ? 1 : action.dir === -1 ? -1 : 0;
    if (!dir || typeof b.budget !== 'number') throw new FmcError('invalid_answer');
    return execute(P.renorm({ ...b, budget: Math.max(300000, b.budget + dir * E.STEP), budgetMin: null, budgetFrom: null, budgetTarget:null }), locale);
  }
  const k = String(action.key || ''), nb: Brief = { ...b };
  if (action.kind === 'fix') {
    if (!['seats', 'chinese', 'powertrain', 'body', 'brand', 'brand_only', 'drive', 'budget'].includes(k)) throw new FmcError('invalid_answer');
    if (k === 'seats') nb.seats = null; if (k === 'chinese') nb.chinese = 'open'; if (k === 'powertrain') nb.pt = 'open';
    if (k === 'body') { nb.body = null; nb.bodyAny = true; } if (k === 'brand') nb.brandsExclude = []; if (k === 'brand_only') nb.brandsOnly = []; if (k === 'drive') nb.drive4 = null;
    if (k === 'powertrain') nb.ptNo = [];
    if (k === 'budget') { const to = Number(action.to); if (!Number.isFinite(to) || to < 300000 || to > 50000000) throw new FmcError('invalid_answer'); nb.budget = to; }
    return execute(k === 'budget' ? P.renorm(nb) : nb, locale);
  }
  if (action.kind === 'relax') {
    if (!['seats', 'chinese', 'drive', 'body', 'brand', 'budget'].includes(k)) throw new FmcError('invalid_answer');
    if (k === 'seats') nb.seats = null; if (k === 'chinese') nb.chinese = 'open'; if (k === 'drive') nb.drive4 = null;
    if (k === 'body') { nb.body = null; nb.bodyAny = true; } if (k === 'brand') nb.brandsExclude = [];
    if (k === 'budget') {
      const r0 = E.recommend(rankScope(b,ds,T).U, isBevBrief(b)?engineBrief(b):b); // BEV-only: the nearest budget that fits a verified fully electric car
      if (!r0.shortlist) throw new FmcError('invalid_answer');
      const e = Math.min(...r0.shortlist.rows.map((z: any) => z.entry || Infinity));
      nb.budget = Math.ceil(e / E.STEP) * E.STEP;
      return execute(P.renorm(nb), locale);
    }
    return execute(nb, locale);
  }
  throw new FmcError('invalid_answer');
}

/* ---------- engine-owned UI copy for the client (strings only; functions evaluated here) ---------- */
export function uiCopy(locale: Locale) {
  const s = S(locale), P = presenter(locale);
  const onSale = bound().ds.U.models.filter((m: any) => m.u && m.body !== 'pickup').length;
  const SLOT = '\u0000';
  const split = (f: (x: string) => string) => f(SLOT).split(SLOT);
  return {
    dir: s.dir, w_label: s.w_label, w_ph: s.w_ph, w_empty: s.w_empty, w_go: s.w_go, w_examples: s.w_examples, examples: s.examples as string[],
    w_guided: s.w_guided, w_foot: s.w_foot(P.num(onSale)), back: s.back, cont: s.cont, skip_q: s.skip_q, heard: s.heard, prio_check_h: s.prio_check_h,
    s_eyebrow: s.s_eyebrow, s_h: s.s_h, s_q: s.s_q, s_yes: s.s_yes, s_edit: s.s_edit,
    e_h: s.e_h, e_brands: s.e_brands, e_brand_ph: s.e_brand_ph, e_brand_only: s.e_brand_only, e_brand_excl: s.e_brand_excl, e_add: s.e_add, e_add_ph: s.e_add_ph,
    e_save: s.e_save, e_budget_mode: s.e_budget_mode as Record<string, string>, e_stretch: s.e_stretch, s_rows: s.s_rows as Record<string, string>, unresolved_hint: s.unresolved_hint,
    r_based: s.r_based, r_edit: s.r_edit, share: s.share, r_restart: s.r_restart, r_budget: s.r_budget, minus: s.minus, plus: s.plus,
    alts_h: s.alts_h, compare: s.compare, compare_hide: s.compare_hide, details: s.details, check_h: s.check_h, in_range: s.in_range,
    bev: (({ noneH, noneP, noneOpen, noneKeep, verifiedNote }) => ({ noneH, noneP, noneOpen, noneKeep, verifiedNote }))(bevCopy(locale)),
    matching: s.matching(P.num(onSale)), copied: s.copied, step_amount: T_STEP(), egp: split(s.egp), mill: split(s.mill),
  };
}
const T_STEP = () => bound().T._internals.E.STEP as number;
