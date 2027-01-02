'use client';
import { isCeoConfirmedSlug } from '@/lib/vehicles/egypt-presence';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { setAnalyticsContext, track } from '@/lib/analytics/client';
import { pushFindMyCarComplete } from '@/lib/analytics/fmc-complete';
import { dict } from '@/lib/i18n/dictionaries';
import VerifyForm from '@/components/VerifyForm';
import FmcNextSteps from '@/components/growth/FmcNextSteps';
import { ImageCredit } from '@/components/ImageCredit';
import type { ResultPhoto } from '@/lib/vehicles/types';

/* Find My Car client. Every human-facing string inside the tool is P1 engine-owned copy delivered by the server
   (uiCopy / question descriptors / ci.reco.v1 {html,text}); this component adds layout and P5 site links only.
   html fragments are the released P1 markup: data values escaped by P1, fixed classes (ci.reco.v1 schema).
   The working brief lives only in this component's memory (no URL, storage or analytics). */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Copy = Record<string, any>;
type Frag = { html: string; text: string };
type Q = { id: string; step: number; step_label: string; title: string; hint: string; heard: string[]; kind: 'budget' | 'text' | 'multi' | 'single';
  options: { v: string; t: string; s: string; scored: boolean }[]; placeholder: string | null; budget: { value: number; mode: string; stretch: boolean } | null };
type Interpretation = {
  constraints?: { budget?: number | null; budgetMode?: string | null; stretch?: boolean; fullyElectricOnly?: boolean; seats?: number | null; body?: string[]; brandOnly?: string[]; brandExclude?: string[]; powertrainExclude?: string[] };
  preferences?: { targetBudget?: number | null; powertrain?: string | null; brand?: string[]; chinese?: string | null; priorities?: string[]; usage?: string | null };
  charging?: string | null; comparison?: boolean; unresolved?: string[]; seatPolicy?: string | null; seatScope?: string | null; conditionalFallback?: string | null;
};
type View =
  | { view: 'welcome' }
  | { view: 'q'; brief: any; asked: string[]; path: string; q: Q; interpretation?: Interpretation }
  | { view: 'summary'; brief: any; rows: { key: string; label: string; value: Frag }[]; interpretation?: Interpretation }
  | { view: 'edit'; brief: any; form: any }
  | { view: 'result'; brief: any; result: any; website: Record<string, string | null>; photos?: Record<string, ResultPhoto | null>; interpretation?: Interpretation; fallbackOffer?: { kind: 'fix'; key: string; label: string } | null };
type SiteCopy = { carPage: string; compareOnSite: string; loading: string; error: string; retry: string; notOnSite: string };

// P1 fragments are rendered as delivered, except P1 dataset photos hosted off-site: they are not P2-accepted and the CSP blocks
// them, so the <figure> is dropped before rendering (the result object and its hashes are untouched).
const offsiteFigure = /<figure\b[^>]*>\s*<img\b[^>]*\bsrc="(?:https?:)?\/\/[^"]*"[\s\S]*?<\/figure>/g;
const plain = (s: string) => String(s).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const words = {
  ar: { stages:['احكيلي','نضبط طلبك','قارن واختار'], welcome:'عربيتك على مقاس حياتك.', intro:'احكيلي ميزانيتك واحتياجاتك، ونقارن لك الأنسب.', question:'نضبط طلبك.', summary:'شروطك وتفضيلاتك', result:'اختياراتك للمقارنة', named:'مقارنة العربيات', noMatch:'مفيش اختيار مؤكد يطابق شروطك.', edit:'عدّل طلبك', hard:'شروط أساسية', soft:'تفضيلات', needed:'محتاج تأكيد', more:'التفاصيل والمصدر', image:'مصدر الصورة', globalImage:'صورة عالمية للموديل', keep:'خلي الشروط زي ما هي', share:'شارك', compare:'قارن الاختيارات', compareHide:'اخفي المقارنة', selected:'الفئة', list:'قائمة وكيل', estimate:'سعر سوق', mixed:'أسعار من مصادر مختلفة', unknown:'المعلومة لسه مش مؤكدة', budget:'الميزانية', target:'السعر المستهدف', cap:'حد أقصى', around:'حوالي', stretch:'مرونة إضافية', ev:'كهرباء بالكامل فقط', petrol:'بنزين', hybrid:'هايبرد', no:'بدون', seats:'مقاعد', charging:'الشحن', home:'في البيت', noHome:'مش متاح في البيت', unsure:'مش مؤكد', prefer:'أفضل', noChina:'أفضل غير الصينية', conditional:'كهرباء أولاً؛ بديل بنزين بموافقتك', charges:'الشحن المنزلي', preferredBrand:'ماركة تفضلها', exclusions:'استبعد نوع محرك', targetOptional:'ميزانية مستهدفة (اختياري)', moreSpecs:'احتياجات إضافية', refine:'راجع الشروط', source:'مصدر السعر', date:'تاريخ السعر', versions:'الفئات والأسعار', close:'إغلاق' },
  en: { stages:['Tell us','Refine your needs','Compare & choose'], welcome:'Find a car that fits your life.', intro:'Tell us your budget and needs. We’ll help you compare.', question:'Refine your needs.', summary:'Requirements & preferences', result:'Your shortlist', named:'Compare your cars', noMatch:'No verified match meets your requirements.', edit:'Edit needs', hard:'Requirements', soft:'Preferences', needed:'Needs confirmation', more:'Details & evidence', image:'Image source', globalImage:'Global model photo', keep:'Keep my requirements', share:'Share', compare:'Compare options', compareHide:'Hide comparison', selected:'Version', list:'Distributor list', estimate:'Market price', mixed:'Mixed price sources', unknown:'Not yet confirmed', budget:'Budget', target:'Target price', cap:'Maximum', around:'Around', stretch:'Stretch allowed', ev:'Fully electric only', petrol:'Petrol', hybrid:'Hybrid', no:'Exclude', seats:'seats', charging:'Charging', home:'At home', noHome:'No home charging', unsure:'Unconfirmed', prefer:'Prefer', noChina:'Prefer non-Chinese', conditional:'Electric first; petrol only with consent', charges:'Home charging', preferredBrand:'Preferred brand', exclusions:'Exclude powertrain', targetOptional:'Preferred target (optional)', moreSpecs:'More criteria', refine:'Review requirements', source:'Price source', date:'Price date', versions:'Versions & prices', close:'Close' },
} as const;
type Locale = 'ar'|'en';
const ui = (locale: string) => words[locale === 'ar' ? 'ar' : 'en'];
const bodyNames: Record<string, [string,string]> = {suv:['SUV','SUV'],sedan:['سيدان','Sedan'],hatch:['هاتشباك','Hatchback'],mpv:['MPV','MPV'],pickup:['بيك أب','Pickup'],coupe:['كوبيه','Coupe'],wagon:['ستيشن','Wagon'],convertible:['كابريوليه','Convertible']};
const numeric = (n: number) => new Intl.NumberFormat('en-US').format(n);
function Steps({locale, active}: {locale:Locale; active:number}) {
  return <nav aria-label={locale==='ar'?'مراحل اختيار العربية':'Car selection stages'} className="fmc-stages">{ui(locale).stages.map((x,i)=><div className={active===i+1?'active':active>i+1?'done':''} key={x} aria-current={active===i+1?'step':undefined}><bdi>{String(i+1).padStart(2,'0')}</bdi><span>{x}</span></div>)}</nav>;
}
function InterpretedCriteria({v, locale, onEdit, rows=[]}: {v?:Interpretation; locale:Locale; onEdit?:()=>void; rows?:{key:string;label:string;value:Frag}[]}) {
  if(!v)return null; const c=v.constraints||{}, p=v.preferences||{}, t=ui(locale), ar=locale==='ar';
  const hard:string[]=[], soft:string[]=[], clarify:string[]=[]; const row=(k:string)=>{const r=rows.find(x=>x.key===k);return r?plain(r.value.text||r.value.html):''};
  const pt=(x:string)=>x==='ev'||x==='bev'?(ar?'كهرباء بالكامل':'Fully electric'):x==='hybrid'?t.hybrid:x==='petrol'?t.petrol:x;
  if(typeof c.budget==='number'&&c.budget>0){ const x=(c.budgetMode==='range'&&row('budget'))?row('budget'):(c.budgetMode==='max'?t.cap:c.budgetMode==='around'?t.around:t.budget)+' '+numeric(c.budget)+(ar?' ج.م':' EGP'); (c.budgetMode==='around'?soft:hard).push(x);}
  if(c.stretch)soft.push(t.stretch);
  if(c.fullyElectricOnly)hard.push(t.ev);
  if(c.seats)hard.push(numeric(c.seats)+' '+t.seats);
  for(const x of c.body||[])if(bodyNames[x])hard.push(bodyNames[x][ar?0:1]);
  if(c.brandOnly?.length&&row('only'))hard.push(row('only'));
  if(c.brandExclude?.length&&row('avoid'))hard.push(t.no+' '+row('avoid'));
  for(const x of c.powertrainExclude||[])hard.push(t.no+' '+pt(x));
  if(typeof p.targetBudget==='number'&&p.targetBudget>0)soft.push(t.target+' '+numeric(p.targetBudget)+(ar?' ج.م':' EGP'));
  if(p.powertrain&&!c.fullyElectricOnly)soft.push(t.prefer+' '+pt(p.powertrain));
  if(p.brand?.length&&row('brands'))soft.push(t.prefer+' '+row('brands'));
  if(row('usage'))soft.push(row('usage'));
  if(row('who'))soft.push(row('who'));
  if(row('priorities'))soft.push(row('priorities'));
  if(row('shortlist'))soft.push(row('shortlist'));
  if(p.chinese==='prefer_not')soft.push(t.noChina);
  if(v.charging)soft.push(t.charging+': '+(v.charging==='home'?t.home:v.charging==='no_home'?t.noHome:t.unsure));
  if(v.conditionalFallback==='petrol')soft.push(t.conditional);
  for(const x of v.unresolved||[])clarify.push(x==='pt'?(ar?'نوع المحرك':'Powertrain'):(ar?'عدد المقاعد':'Seats'));
  if(!hard.length&&!soft.length&&!clarify.length)return null;
  const group=(label:string, values:string[], kind:string)=>values.length?<div className="fmc-criteria-group" key={kind}><span className="fmc-criteria-label">{label}</span><div className="chips">{values.map((x,i)=>onEdit?<button type="button" key={x+i} onClick={onEdit} className={'chip fmc-criterion '+kind}>{x}</button>:<span key={x+i} className={'chip fmc-criterion '+kind}>{x}</span>)}</div></div>:null;
  return <div className="fmc-criteria" aria-label={t.summary}>{group(t.hard,hard,'hard')}{group(t.soft,soft,'soft')}{group(t.needed,clarify,'unresolved')}</div>;
}
const H = ({ html, as: As = 'span', className, id }: { html: string; as?: any; className?: string; id?:string }) => <As className={className} id={id} dangerouslySetInnerHTML={{ __html: (html || '').replace(offsiteFigure, '') }} />;

async function call(body: Record<string, unknown>) {
  const res = await fetch('/api/v1/recommendation', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
  const j = await res.json().catch(() => ({ error: 'unavailable' }));
  if (!res.ok) throw Object.assign(new Error(j.error || 'unavailable'), { code: j.error || 'unavailable' });
  return j;
}

export default function FindMyCar({ locale, site, shareToken, identityEnabled = false, leadsEnabled = false, leadEmail = false, initialCopy = null }: { locale: 'en' | 'ar'; site: SiteCopy; shareToken: string | null; identityEnabled?: boolean; leadsEnabled?: boolean; leadEmail?: boolean; initialCopy?: Copy | null }) {
  // P1 UI copy is rendered on the server (same uiCopy() the status op returns) so the first paint is final: no skeleton swap / layout shift.
  const [copy, setCopy] = useState<Copy | null>(initialCopy);
  const [view, setView] = useState<View>({ view: 'welcome' });
  const [stack, setStack] = useState<View[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const last = useRef<(() => void) | null>(null);
  const completeSent = useRef(false); // find_my_car_complete fires once per flow (reset on restart); shared-link views never count

  const run = useCallback(async (body: Record<string, unknown>, opts: { push?: boolean; matching?: boolean } = {}) => {
    const retry = () => run(body, opts);
    last.current = retry;
    setErr(null); setBusy(opts.matching ? 'matching' : 'loading');
    try {
      const next = await call({ locale, ...body }) as View;
      if (opts.push !== false) setStack(s => [...s, view]);
      setView(next);
      if (next.view === 'result') {
        const r = next.result;
        setAnalyticsContext({ engine_version: r.engine_version, universe_version: r.universe_version, result_id: r.result_id });
        track('fmc_result_view', { mode: r.mode, confidence_level: r.confidence?.level ?? null, hero_id: r.hero?.id ?? null, alt_ids: (r.alternatives || []).map((a: any) => a.id), result_id: r.result_id, outside_site: Object.values(next.website).filter(v => v === null).length });
        if (!completeSent.current && body.op !== 'shared') { completeSent.current = true; pushFindMyCarComplete(window, r.budget?.amount, (r.hero ? 1 : 0) + (r.alternatives?.length ?? 0)); }
        if (opts.push !== false && r.share?.r) history.replaceState(history.state, '', `?r=${r.share.r}`);
      }
      requestAnimationFrame(() => top.current?.focus());
    } catch (e: any) {
      setErr(e.code || 'unavailable');
      track('fmc_error', { code: String(e.code || 'unavailable').slice(0, 32) });
    } finally { setBusy(null); }
  }, [locale, view]);

  useEffect(() => {
    if (initialCopy) return;
    call({ op: 'status', locale }).then(j => setCopy(j.copy)).catch(e => setErr(e.code || 'unavailable'));
  }, [locale, initialCopy]);
  useEffect(() => { if (copy && shareToken) run({ op: 'shared', r: shareToken }, { push: false }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [copy, shareToken]);

  const back = () => { const s = [...stack]; const prev = s.pop(); if (prev) { setStack(s); setView(prev); } };
  const openEdit = async () => {
    if (!('brief' in view)) return;
    setErr(null);
    try { const form=await call({op:'edit_form',locale,brief:view.brief}); setStack(s=>[...s,view]);setView({view:'edit',brief:view.brief,form}); }
    catch(e:any){setErr(e.code||'unavailable');}
  };
  const restart = () => { completeSent.current = false; setStack([]); setView({ view: 'welcome' }); history.replaceState(history.state, '', location.pathname); };

  if (!copy) {
    return err ? <ErrorPanel site={site} onRetry={() => location.reload()} /> : <div className="state-panel" aria-busy="true"><div className="skeleton" style={{ width: '60%' }} /><div className="skeleton" /></div>;
  }
  return (
    <div className="fmc" dir={copy.dir} data-fmc-view={view.view}>
      <Steps locale={locale} active={view.view==='welcome'?1:view.view==='result'?3:2} />
      <div ref={top} tabIndex={-1} className="fmc-focus" aria-live="polite">
        {busy === 'matching' ? <section className="fmc-matching" role="status"><H as="p" html={copy.matching} /><div className="fmc-scan"><i /></div></section> : null}
        {busy === 'loading' ? <p className="small" role="status">{site.loading}</p> : null}
      </div>
      {err ? <ErrorPanel site={site} onRetry={() => last.current?.()} /> : null}
      {view.view === 'welcome' ? <Welcome locale={locale} copy={copy} onText={text => { track('fmc_start', { path: 'text' }); run({ op: 'start', path: 'text', text }); }} onGuided={() => { track('fmc_start', { path: 'guided' }); run({ op: 'start', path: 'guided' }); }} /> : null}
      {view.view === 'q' ? <Question key={view.q.id + view.q.step} copy={copy} locale={locale} v={view} onBack={back} onEdit={view.interpretation?openEdit:undefined} onAnswer={value => { track('fmc_q_answer', { q_id: view.q.id, step: view.q.step }); run({ op: 'answer', brief: view.brief, asked: view.asked, path: view.path, q: view.q.id, value }); }} /> : null}
      {view.view === 'summary' ? <Summary copy={copy} locale={locale} v={view} onBack={back} onConfirm={() => { track('fmc_summary_confirm', { keys: view.rows.map(r => r.key) }); run({ op: 'execute', brief: view.brief }, { matching: true }); }} onEdit={() => { track('fmc_summary_edit', {}); void openEdit(); }} /> : null}
      {view.view === 'edit' ? <Edit copy={copy} v={view} locale={locale} onBack={back} onSave={edit => run({ op: 'edit_save', brief: view.brief, edit })} /> : null}
      {view.view === 'result' ? <Result copy={copy} site={site} locale={locale} v={view} identityEnabled={identityEnabled} leadsEnabled={leadsEnabled} leadEmail={leadEmail} onRestart={restart}
        onEdit={openEdit}
        onAdjust={action => { track('fmc_adjust', { kind: action.kind, key: action.key ?? null }); run({ op: 'adjust', brief: view.brief, action }); }} /> : null}
    </div>
  );
}

function ErrorPanel({ site, onRetry }: { site: SiteCopy; onRetry: () => void }) {
  return <section className="state-panel" role="alert"><p style={{ margin: 0 }}>{site.error}</p><div><button className="btn btn-ghost" type="button" onClick={onRetry}>{site.retry}</button></div></section>;
}

function Welcome({ locale, copy, onText, onGuided }: { locale:Locale; copy: Copy; onText: (t: string) => void; onGuided: () => void }) {
  const [text, setText] = useState(''); const [empty, setEmpty] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  return (
    <section className="fmc-welcome fmc-v3-welcome">
      <div className="fmc-welcome-intro"><h1>{ui(locale).welcome}</h1><p className="lede">{ui(locale).intro}</p></div>
      <figure className="fmc-welcome-photo"><img src="/media/p2/models/chery-tiggo-9.webp" width={1920} height={600} alt="Chery Tiggo 9" /></figure>
      <div className="fmc-welcome-entry"><form className="fmc-brief" noValidate onSubmit={e => { e.preventDefault(); const t = text.trim(); if (!t) { setEmpty(true); return; } onText(t); }}>
        <label htmlFor="fmc-brief" className="fmc-label">{copy.w_label}</label>
        <textarea id="fmc-brief" ref={ta} rows={3} dir="auto" placeholder={copy.w_ph} value={text} maxLength={1000} onChange={e => { setText(e.target.value); setEmpty(false); }} />
        {empty ? <p className="small" role="alert">{copy.w_empty}</p> : null}
        <div className="fmc-actions"><button className="btn btn-primary" type="submit" data-fmc="go">{locale==='ar'?'خلّينا نلاقي عربيتك ←':'Find my car →'}</button></div>
      </form>
      <div className="fmc-examples">
        <p className="label-mono">{copy.w_examples}</p>
        <div className="chips">{(copy.examples as string[]).map((x, i) => <button key={i} type="button" className="chip" onClick={() => { setText(x); ta.current?.focus(); }}>{x}</button>)}</div>
      </div>
      <button className="link-btn" type="button" onClick={onGuided} data-fmc="guided">{copy.w_guided}</button>
      <p className="small fmc-intent-trust">{locale==='ar'?'من غير تسجيل أو رقم موبايل.':'No sign-in or phone number required.'}</p></div>
    </section>
  );
}

const money = (copy: Copy, n: number) => `<span class="money">${copy.egp[0]}<span class="num">${Number(Math.round(n)).toLocaleString('en-US')}</span>${copy.egp[1]}</span>`;

function BudgetCard({ copy, init, onChange }: { copy: Copy; init: { value: number; mode: string; stretch: boolean }; onChange: (v: { budget: number; mode: string; stretch: boolean; changed?: boolean }) => void }) {
  const [b, setB] = useState(init.value), [mode, setMode] = useState(init.mode), [stretch, setStretch] = useState(init.stretch);
  const [changed, setChanged] = useState(false);
  useEffect(() => { onChange({ budget: b, mode, stretch: mode === 'max' && stretch, changed }); }, [b, mode, stretch, changed, onChange]);
  const step = (d: number) => { setChanged(true); setB(v => Math.max(300000, Math.min(20000000, v + d * copy.step_amount))); };
  return (
    <div className="budget-card">
      <div className="budget-row">
        <button className="icon-btn" type="button" aria-label={copy.minus} onClick={() => step(-1)}>−</button>
        <H className="budget-val" html={money(copy, b)} />
        <button className="icon-btn" type="button" aria-label={copy.plus} onClick={() => step(1)}>+</button>
      </div>
      <div className="chips" role="radiogroup">{['around', 'max'].map(k => <button key={k} type="button" role="radio" className="chip" aria-checked={mode === k} aria-pressed={mode === k} onClick={() => { setChanged(true); setMode(k); }}>{copy.e_budget_mode[k]}</button>)}</div>
      <label className="check-line"><input type="checkbox" checked={stretch} disabled={mode !== 'max'} onChange={e => { setChanged(true); setStretch(e.target.checked); }} /> {copy.e_stretch}</label>
    </div>
  );
}

function Question({ copy, locale, v, onBack, onEdit, onAnswer }: { copy: Copy; locale:Locale; v: Extract<View, { view: 'q' }>; onBack: () => void; onEdit?:()=>void; onAnswer: (value: unknown) => void }) {
  const q = v.q;
  const budget = useRef<unknown>(null);
  const setBudget = useCallback((x: unknown) => { budget.current = x; }, []);
  const [more, setMore] = useState(''); const [picked, setPicked] = useState<string[]>([]);
  const opt = (o: Q['options'][number], multi: boolean) => (
    <button key={o.v} className="opt" type="button" data-v={o.v} {...(multi ? { role: 'checkbox', 'aria-checked': picked.includes(o.v) } : {})}
      onClick={() => multi ? setPicked(p => p.includes(o.v) ? p.filter(x => x !== o.v) : p.length >= 3 ? p : [...p, o.v]) : onAnswer(o.v)}>
      <H className="t" html={o.t} /><H className="s" html={o.s} />
    </button>
  );
  return (
    <section className="fmc-question" aria-labelledby="fmc-q-h">
      <div className="fmc-top"><span className="label-mono visually-hidden">{q.step_label}</span><button className="link-btn" type="button" onClick={onBack}>← {copy.back}</button>{onEdit?<button type="button" className="link-btn" onClick={onEdit}>{ui(locale).edit}</button>:null}</div>
      <InterpretedCriteria v={v.interpretation} locale={locale} onEdit={onEdit} />
      {v.interpretation&&q.heard.length?<details className="fmc-more-criteria"><summary>{ui(locale).moreSpecs}</summary><div className="chips">{q.heard.map((h,i)=><H key={i} className="chip" html={h}/>)}</div></details>:null}
      {!v.interpretation&&q.heard.length ? <div className="fmc-heard"><span className="small">{copy.heard}</span> {q.heard.map((h, i) => <H key={i} className="chip" html={h} />)}</div> : null}
      <div className="fmc-q-head"><H as="h1" id="fmc-q-h" html={q.title} />{q.hint?<H as="p" className="sub" html={q.hint} />:null}</div>
      {q.kind === 'budget' && q.budget ? <>
        <BudgetCard copy={copy} init={q.budget} onChange={setBudget} />
        <div className="fmc-actions"><button className="btn btn-primary" type="button" onClick={() => onAnswer(budget.current)}>{copy.cont}</button></div>
      </> : null}
      {q.kind === 'text' ? <>
        <textarea rows={3} dir="auto" placeholder={q.placeholder ?? ''} value={more} maxLength={1000} onChange={e => setMore(e.target.value)} aria-labelledby="fmc-q-h" />
        <div className="fmc-actions"><button className="btn btn-primary" type="button" onClick={() => onAnswer(more)}>{copy.cont}</button><button className="link-btn" type="button" onClick={() => onAnswer('')}>{copy.skip_q}</button></div>
      </> : null}
      {q.kind === 'multi' ? <>
        <div className="options">{q.options.filter(o => o.scored).map(o => opt(o, true))}</div>
        <p className="label-mono">{copy.prio_check_h}</p>
        <div className="options">{q.options.filter(o => !o.scored).map(o => opt(o, true))}</div>
        <div className="fmc-actions"><button className="btn btn-primary" type="button" onClick={() => onAnswer(picked)}>{copy.cont}</button><button className="link-btn" type="button" onClick={() => onAnswer([])}>{copy.skip_q}</button></div>
      </> : null}
      {q.kind === 'single' ? <div className="options">{q.options.map(o => opt(o, false))}</div> : null}
      {q.kind === 'single' && !(v.interpretation?.unresolved?.length) && q.options.some(o=>o.v==='open'||o.v==='any') ? <div className="fmc-single-skip"><button className="link-btn" type="button" onClick={()=>onAnswer(q.options.find(o=>o.v==='open'||o.v==='any')!.v)}>{copy.skip_q}</button></div>:null}
    </section>
  );
}

function Summary({ copy, locale, v, onBack, onConfirm, onEdit }: { copy: Copy; locale:Locale; v: Extract<View, { view: 'summary' }>; onBack: () => void; onConfirm: () => void; onEdit: () => void }) {
  return (
    <section className="fmc-summary" aria-labelledby="fmc-s-h">
      <div className="fmc-top"><button className="link-btn" type="button" onClick={onBack}>← {copy.back}</button></div>
      <h1 id="fmc-s-h">{ui(locale).summary}</h1>
      <InterpretedCriteria v={v.interpretation} locale={locale} onEdit={onEdit} rows={v.rows} />
      <details className="fmc-more-criteria" open={!v.interpretation}><summary>{ui(locale).moreSpecs}</summary><dl className="specs understood">{v.rows.map(r => <div key={r.key}><dt>{r.label}</dt><H as="dd" html={r.value.html} /></div>)}</dl></details>
      <div className="fmc-actions"><button className="btn btn-primary" type="button" onClick={onConfirm} data-fmc="confirm">{locale==='ar'?'ورّيني الاختيارات ←':'Show my options →'}</button><button className="btn btn-ghost" type="button" onClick={onEdit}>{copy.s_edit}</button></div>
    </section>
  );
}

function Edit({ copy, v, locale, onBack, onSave }: { copy: Copy; v: Extract<View, { view: 'edit' }>; locale: string; onBack: () => void; onSave: (e: unknown) => void }) {
  const f = v.form;
  const budget = useRef<any>({ budget: f.budget.value, mode: f.budget.mode, stretch: f.budget.stretch });
  const setBudget = useCallback((x: unknown) => { budget.current = x; }, []);
  const [sel, setSel] = useState<Record<string, string[]>>(Object.fromEntries(f.groups.map((g: any) => [g.key, g.sel.filter(Boolean)])));
  const [only, setOnly] = useState<{ id: string; html: string }[]>(f.only), [excl, setExcl] = useState<{ id: string; html: string }[]>(f.excl);
  const [unres, setUnres] = useState<string[]>(f.unresolved), [cars, setCars] = useState<{ id: string; html: string; label: string }[]>(f.cars);
  const [added, setAdded] = useState<string[]>([]);
  const [brandText, setBrandText] = useState(''), [carText, setCarText] = useState('');
  const ie=f.interpretationEdit; const t=ui(locale);
  const [prefer,setPrefer]=useState<{id:string;html:string}[]>(ie?.brandsPrefer||[]);
  const [ptNo,setPtNo]=useState<string[]>(ie?.powertrainExclude||[]);const [ptDirty,setPtDirty]=useState(false);
  const [charging,setCharging]=useState<string>(ie?.charging||'');const [chargingDirty,setChargingDirty]=useState(false);
  const [target,setTarget]=useState<string>(ie?.targetBudget==null?'':String(ie.targetBudget));const [targetDirty,setTargetDirty]=useState(false);
  const [preferDirty,setPreferDirty]=useState(false);
  const toggle = (g: any, k: string) => setSel(s => {
    const cur = s[g.key] || [], on = cur.includes(k);
    if (!g.multi) return { ...s, [g.key]: on ? [] : [k] };
    if (g.key === 'body') return { ...s, body: k === 'any' ? ['any'] : on ? cur.filter(x => x !== k) : [...cur.filter(x => x !== 'any'), k] };
    return { ...s, [g.key]: on ? cur.filter(x => x !== k) : [...cur, k] };
  });
  const addBrands = async (kind: 'only' | 'excl' | 'prefer') => {
    const { items } = await call({ op: 'parse_names', locale, kind: 'brand', text: brandText });
    for (const it of items as { id: string; html: string }[]) {
      if(kind==='prefer'){setPreferDirty(true);setPrefer(o=>[...o.filter(x=>x.id!==it.id),it]);continue;}
      setOnly(o => [...o.filter(x => x.id !== it.id), ...(kind === 'only' ? [it] : [])]);
      setExcl(o => [...o.filter(x => x.id !== it.id), ...(kind === 'excl' ? [it] : [])]);
      if(kind==='excl'&&prefer.some(x=>x.id===it.id)){setPreferDirty(true);setPrefer(o=>o.filter(x=>x.id!==it.id));}
    }
    setBrandText('');
  };
  const addCar = async () => {
    const { items } = await call({ op: 'parse_names', locale, kind: 'car', text: carText });
    for (const it of items as { id: string; html: string; label: string }[]) if (!cars.some(c => c.id === it.id)) { setCars(c => [...c, it]); setAdded(a => [...a, it.id]); }
    setCarText('');
  };
  return (
    <section className="fmc-edit" aria-labelledby="fmc-e-h">
      <div className="fmc-top"><button className="link-btn" type="button" onClick={onBack}>← {copy.back}</button></div>
      <h1 id="fmc-e-h">{copy.e_h}</h1>
      <div className="fmc-edit-grid">
        <div><p className="fmc-label">{copy.s_rows.budget}</p><BudgetCard copy={copy} init={f.budget} onChange={setBudget} /></div>
        {f.groups.map((g: any) => (
          <div key={g.key} className={g.full ? 'full' : ''}><H as="p" className="fmc-label" html={g.label} />
            <div className="chips">{g.options.map((o: any) => <button key={o.v} type="button" className="chip" aria-pressed={(sel[g.key] || []).includes(o.v)} onClick={() => toggle(g, o.v)}><H html={o.t} /></button>)}</div></div>
        ))}
        <div className="full"><p className="fmc-label">{copy.e_brands}</p>
          {unres.length ? <p className="small">{copy.s_rows.unresolved}: {unres.map(u => <button key={u} type="button" className="chip" onClick={() => setUnres(x => x.filter(y => y !== u))}><span dir="auto">“{u}”</span> ×</button>)}<br />{copy.unresolved_hint}</p> : null}
          <div className="chips">{only.map(x => <button key={x.id} type="button" className="chip" onClick={() => setOnly(o => o.filter(y => y.id !== x.id))}>{copy.s_rows.only}: <H html={x.html} /> ×</button>)}</div>
          <div className="chips">{excl.map(x => <button key={x.id} type="button" className="chip" onClick={() => setExcl(o => o.filter(y => y.id !== x.id))}>{copy.s_rows.avoid}: <H html={x.html} /> ×</button>)}</div>
          {ie?<div className="chips">{prefer.map(x=><button key={x.id} type="button" className="chip" onClick={()=>{setPreferDirty(true);setPrefer(o=>o.filter(y=>y.id!==x.id));}}>{t.prefer}: <H html={x.html}/> ×</button>)}</div>:null}
          <div className="fmc-add"><input type="text" dir="auto" value={brandText} maxLength={200} placeholder={copy.e_brand_ph} aria-label={copy.e_brands} onChange={e => setBrandText(e.target.value)} />
            <button type="button" className="btn btn-ghost" onClick={() => addBrands('only')}>{copy.e_brand_only}</button><button type="button" className="btn btn-ghost" onClick={() => addBrands('excl')}>{copy.e_brand_excl}</button>{ie?<button type="button" className="btn btn-ghost" onClick={()=>addBrands('prefer')}>{t.preferredBrand}</button>:null}</div>
        </div>
        {ie?<details className="full fmc-more-criteria"><summary>{t.moreSpecs}</summary>
          <div className="fmc-extra-edit"><div><label className="fmc-label" htmlFor="fmc-target">{t.targetOptional}</label><input id="fmc-target" type="number" inputMode="numeric" min={1} max={20000000} value={target} onChange={e=>{setTargetDirty(true);setTarget(e.target.value)}}/></div>
          <div><label className="fmc-label" htmlFor="fmc-charge">{t.charges}</label><select id="fmc-charge" value={charging} onChange={e=>{setChargingDirty(true);setCharging(e.target.value)}}><option value="">{t.unsure}</option><option value="home">{t.home}</option><option value="no_home">{t.noHome}</option><option value="uncertain">{t.unsure}</option></select></div>
          <div><p className="fmc-label">{t.exclusions}</p><div className="chips">{[['ev',locale==='ar'?'كهرباء بالكامل':'Fully electric'],['hybrid',t.hybrid],['petrol',t.petrol]].map(([id,label])=><button key={id} className="chip" type="button" aria-pressed={ptNo.includes(id)} onClick={()=>{setPtDirty(true);setPtNo(x=>x.includes(id)?x.filter(y=>y!==id):[...x,id]);}}>{label}</button>)}</div></div></div>
        </details>:null}
        <div className="full"><p className="fmc-label">{copy.s_rows.shortlist}</p>
          <div className="chips">{cars.map(c => <button key={c.id} type="button" className="chip" aria-label={c.label} onClick={() => { setCars(x => x.filter(y => y.id !== c.id)); setAdded(a => a.filter(y => y !== c.id)); }}><H html={c.html} /> ×</button>)}</div>
          <div className="fmc-add"><input type="text" dir="auto" value={carText} maxLength={200} placeholder={copy.e_add_ph} aria-label={copy.e_add} onChange={e => setCarText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCar(); } }} />
            <button type="button" className="btn btn-ghost" onClick={addCar}>+</button></div>
        </div>
      </div>
      <div className="fmc-actions"><button className="btn btn-primary" type="button" onClick={() => onSave({
        budget: { value: budget.current.budget, mode: budget.current.mode, stretch: budget.current.stretch, changed: budget.current.changed }, sel,
        ...(ie?{interpretation:{...(preferDirty?{brandsPrefer:prefer.map(x=>x.id)}:{}),...(ptDirty?{powertrainExclude:ptNo}:{}),...(chargingDirty?{charging:charging||null}:{}),...(targetDirty?{targetBudget:target===''?null:Number(target)}:{})}}:{}),
        only: only.map(x => x.id), excl: excl.map(x => x.id), unresolved: unres, cars: cars.filter(c => !added.includes(c.id)).map(c => c.id), addCars: added,
      })}>{copy.e_save}</button></div>
    </section>
  );
}

/* P5 presentation only. The ordering, eligibility, grades, reasons, warnings and compare evidence
   come from ci.reco.v1; no local reranking or inferred values. */
function Result({ copy, site, locale, v, identityEnabled, leadsEnabled, leadEmail, onRestart, onEdit, onAdjust }: { copy: Copy; site: SiteCopy; locale: Locale; v: Extract<View, { view: 'result' }>; identityEnabled: boolean; leadsEnabled: boolean; leadEmail: boolean; onRestart: () => void; onEdit: () => void;
  onAdjust: (a: { kind: 'budget' | 'fix' | 'relax'; key?: string; to?: number; dir?: number }) => void }) {
  const r = v.result, W = v.website, PH = v.photos ?? {}, t=ui(locale);
  const [cmp,setCmp]=useState(false), [sheet,setSheet]=useState<string|null>(null), [sourceOpen,setSourceOpen]=useState(false), [toast,setToast]=useState<string|null>(null);
  const comparisonRef=useRef<HTMLElement>(null), dialogRef=useRef<HTMLDialogElement>(null);
  const cards:any[]=r.hero?[r.hero,...r.alternatives]:[];
  const onSite=cards.map(c=>W[c.id]).filter((x):x is string=>!!x);
  useEffect(()=>{if(sheet&&dialogRef.current&&!dialogRef.current.open)dialogRef.current.showModal();},[sheet]);
  useEffect(()=>{setCmp(false);setSheet(null);},[r.result_id]);
  const openDetail=(id:string, showSource=false)=>{setSourceOpen(showSource);setSheet(id);track('evidence_open',{model_id:id});};
  const closeDetail=()=>{dialogRef.current?.close();setSheet(null)};
  const siteLink=(id:string)=>W[id]
    ? <Link prefetch={false} className="link" href={`/${locale}/cars/${W[id]}`} data-fmc-site-link={id}>{site.carPage} ↗</Link>
    : <span className="small" data-fmc-not-on-site={id}>{site.notOnSite}</span>;
  const delegate=(e:MouseEvent)=>{
    const el=(e.target as HTMLElement).closest('[data-detail],[data-fix],[data-relax]') as HTMLElement|null;
    if(!el)return;
    if(el.dataset.detail)openDetail(el.dataset.detail);
    else if(el.dataset.fix)onAdjust({kind:'fix',key:el.dataset.fix,...(el.dataset.to?{to:Number(el.dataset.to)}:{})});
    else if(el.dataset.relax)onAdjust({kind:'relax',key:el.dataset.relax});
  };
  const share=()=>{
    if(!r.share?.r)return;
    const url=`${location.origin}${location.pathname}?r=${r.share.r}`;
    track('cta_click',{cta:'fmc_share'});
    (navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(()=>{setToast(copy.copied);setTimeout(()=>setToast(null),1800)}).catch(()=>window.prompt('',url));
  };
  const toggleCompare=()=>{const next=!cmp;setCmp(next);if(next)requestAnimationFrame(()=>comparisonRef.current?.scrollIntoView({block:'start',behavior:'instant'}));};
  const conciseNotice=(n:Frag)=>{
    if(!n.html.includes('class="note-card verdict-card"'))return n.html;
    const lists:string[]=[]; const summary=locale==='ar'?'الفئات والفروق':'Versions & differences';
    const compact=n.html.replace(/<h3>[\s\S]*?<\/h3>/,'').replace(/<ul class="vs">[\s\S]*?<\/ul>/g,x=>{lists.push(x);return ''});
    return lists.length?compact.replace('</section>',`<details class="fmc-more-criteria"><summary>${summary}</summary>${lists.join('')}</details></section>`):compact;
  };
  const sheetCar=sheet?cards.find(c=>c.id===sheet):null;
  const sheetHtml=sheetCar?sheetCar.html.detail:r.less&&sheet===r.less.id?r.less.detail_html:null;
  const photo=(c:any,index:number)=>{
    const p=PH[c.id];if(!p)return null;
    return <div className="fmc-v3-photo"><img className="fmc-photo" src={p.src} alt={p.alt} data-image-fit={p.fit} width={640} height={400} loading={index===0?'eager':'lazy'} decoding="async" data-fmc-photo={c.id}/>
      {p.scope||p.attribution?<button type="button" onClick={()=>openDetail(c.id,true)} className="fmc-photo-info" aria-label={p.scope==='global_illustrative'?t.globalImage+' — '+t.image:t.image}><span aria-hidden="true">ⓘ</span>{p.scope==='global_illustrative'?<span>{t.globalImage}</span>:null}</button>:null}
      {index>0?<span className="fmc-v3-photo-name" aria-hidden="true"><bdi>{[c.brand,c.model].filter(Boolean).join(' ')}</bdi></span>:null}
    </div>;
  };
  const priceMeta=(c:any)=>{
    const versions=Array.isArray(c.versions)?c.versions:[];
    if(!versions.length)return null;
    const official=versions.every((z:any)=>z.official===true), estimate=versions.every((z:any)=>z.official!==true);
    const dates=[...new Set(versions.map((z:any)=>z.date).filter(Boolean))] as string[];
    return <p className="fmc-price-source"><span>{official?t.list:estimate?t.estimate:t.mixed}</span>{dates.length===1&&versions.every((z:any)=>z.date===dates[0])?<> · <bdi>{dates[0]}</bdi></>:null}{versions.some((z:any)=>z.stale===true)?<> · {locale==='ar'?'آخر سعر متاح':'Last known price'}</>:null}</p>;
  };
  const card=(c:any,i:number)=>{
    const role=i===0&&!r.equal?r.eyebrow:c.role_label;
    return <article key={c.id} className={i===0&&!r.equal?'fmc-hero fmc-card fmc-v3-card':'fmc-card fmc-v3-card'} data-model-id={c.id}>
      {photo(c,i)}
      <div className="fmc-v3-body">
        {role&&!r.equal&&!v.interpretation?.comparison?<H className="fmc-role" html={role.html}/>:null}
        <H as="h2" className="hero-name fmc-model-name" html={c.name.html}/>
        <H as="p" className="fmc-price" html={c.price_range.html}/>
        {c.versions?.length===1?<p className="fmc-grade"><bdi>{c.versions[0].label}{c.versions[0].year?' · '+c.versions[0].year:''}</bdi></p>:null}
        {priceMeta(c)}
        <div className="fmc-v3-checks">
          {c.why?.[0]?<div><span className="fmc-fit-mark" aria-hidden="true">✓</span><H html={c.why[0].html}/></div>:null}
          {c.trade_offs?.[0]?<div className="fmc-trade"><span className="fmc-trade-mark" aria-hidden="true">!</span><H html={c.trade_offs[0].html}/></div>:null}
        </div>
      </div>
      <div className="fmc-v3-card-actions"><button type="button" className="link-btn" data-detail={c.id}>{t.more} <span aria-hidden="true">+</span></button>{siteLink(c.id)}</div>
    </article>;
  };
  return <div className="fmc-result fmc-v3-result" onClick={delegate} data-mode={r.mode} data-result-id={r.result_id} data-engine-version={r.engine_version} data-universe-version={r.universe_version} data-transport-version={r.transport_version}>
    <section className="fmc-brief-bar" aria-labelledby="fmc-r-h">
      <div className="fmc-head"><h1 id="fmc-r-h">{r.mode==='no_match'?t.noMatch:v.interpretation?.comparison?t.named:t.result}</h1><div className="fmc-head-actions"><button className="link-btn" type="button" onClick={onEdit}>{t.edit} ↗</button></div></div>
      <InterpretedCriteria v={v.interpretation} locale={locale} onEdit={onEdit} rows={r.brief_bar}/>
      <details className="fmc-more-criteria" open={!v.interpretation}><summary>{t.moreSpecs}</summary>
        <div className="fmc-budget-inline"><span className="label-mono">{copy.r_budget}</span><button className="icon-btn" type="button" aria-label={copy.minus} onClick={()=>onAdjust({kind:'budget',dir:-1})}>−</button><H className="price-big" html={r.budget.html}/><button className="icon-btn" type="button" aria-label={copy.plus} onClick={()=>onAdjust({kind:'budget',dir:1})}>+</button></div>
        <div className="chips">{r.brief_bar.map((x:any)=><span key={x.key} className="chip"><span className="small">{x.label}:</span> <H html={x.value.html}/></span>)}</div>
      </details>
    </section>
    {r.notices.map((n:Frag,i:number)=><H key={i} html={conciseNotice(n)} as="div" className="fmc-notice-wrap"/>)}
    {r.p5_bev?.only&&r.hero?<p className="small" data-fmc-bev-note="true">{copy.bev.verifiedNote}</p>:null}
    {r.p5_bev?.only&&r.p5_bev.empty?<section className="fmc-bev-none" role="status" data-fmc-bev-empty="true"><p>{copy.bev.noneP}</p><div className="row">
      {v.fallbackOffer? <button className="btn btn-primary" type="button" data-fmc-conditional="true" onClick={()=>onAdjust({kind:v.fallbackOffer!.kind,key:v.fallbackOffer!.key})}>{v.fallbackOffer.label}</button> : typeof r.p5_bev.open_n==='number'&&r.p5_bev.open_n>0?<button className="btn btn-ghost" type="button" data-fmc-bev-open="true" onClick={()=>onAdjust({kind:'fix',key:'powertrain'})}>{String(copy.bev.noneOpen).replace('{n}',String(r.p5_bev.open_n))}</button>:null}
      <button className="btn btn-ghost" type="button" data-fmc-bev-keep="true" onClick={()=>{setToast(locale==='ar'?'شروطك زي ما هي.':'Requirements unchanged.');setTimeout(()=>setToast(null),1800)}}>{t.keep}</button></div></section>:null}
    {r.mode==='no_match'&&r.no_match?<>
      {r.no_match.nearest_html?<H as="div" html={r.no_match.nearest_html}/>:null}
      <section className="nomatch">{r.no_match.head_html?<H as="div" html={r.no_match.head_html.replace(/<h2>[\s\S]*?<\/h2>/,'')}/>:null}<H as="div" html={r.no_match.fixes_html}/></section>
      {!v.brief?.bodyAny&&!v.brief?.bodyImplied&&v.brief?.body?.includes('pickup')&&!v.brief?.notBody?.includes('pickup')?<Link prefetch={false} className="btn btn-ghost" href={`/${locale}/cars?body=pickup`} data-pickup-browse="true">{locale==='ar'?'تصفّح موديلات البيك أب':'Browse pickup models'}</Link>:null}
      {r.no_match.nearest_above.length?<ul className="fmc-site-links">{r.no_match.nearest_above.map((x:any)=><li key={x.id}>{siteLink(x.id)}</li>)}</ul>:null}
      <div className="fmc-actions"><button className="btn btn-primary" type="button" onClick={onEdit}>{t.edit}</button><button className="btn btn-ghost" type="button" onClick={onRestart}>{copy.r_restart}</button></div>
    </>:null}
    {r.hero?<section className={r.equal?'fmc-equal':'fmc-shortlist'} data-fmc-equal={r.equal?'true':undefined}>
      {r.equal?<div className="fmc-equal-note"><h2 className="h3">{r.equal.heading}</h2><p className="small">{r.equal.sub}</p></div>:null}
      <div className="fmc-v3-cards">{cards.map(card)}</div>
      {r.compare_html?<section ref={comparisonRef} className="fmc-compare-panel" hidden={!cmp}><div className="fmc-head"><h2>{t.compare}</h2><button type="button" className="link-btn" onClick={toggleCompare}>{t.compareHide}</button></div><H as="div" html={r.compare_html}/>{onSite.length>=2?<Link prefetch={false} className="btn btn-ghost" href={`/${locale}/compare?ids=${onSite.slice(0,3).join(',')}`}>{site.compareOnSite}</Link>:null}</section>:onSite.length>=2?<Link prefetch={false} className="btn btn-ghost" href={`/${locale}/compare?ids=${onSite.slice(0,3).join(',')}`}>{site.compareOnSite}</Link>:null}
    </section>:null}
    {r.less?<section className="note-card"><h3>{r.less.heading}</h3><H as="p" html={r.less.html}/><button className="link-btn" type="button" data-detail={r.less.id}>{copy.details}</button> {siteLink(r.less.id)}</section>:null}
    {r.checks.length?<details className="fmc-more-criteria fmc-result-checks"><summary>{copy.check_h}</summary><ul className="checks">{r.checks.map((c:any)=><H key={c.key} as="li" html={c.html}/>)}</ul></details>:null}
    {identityEnabled?<details className="note-card fmc-invite" data-fmc-invite="true"><summary>{dict(locale).account.verifyH}</summary><p className="small">{dict(locale).account.verifyBody}</p><VerifyForm locale={locale} enabled={identityEnabled} compact/></details>:null}
    {r.hero?<div className="fmc-bottom-actions">
      {r.compare_html&&cards.length>=2?<button className="btn btn-primary" type="button" aria-expanded={cmp} data-fmc-compare="true" onClick={toggleCompare}>{cmp?t.compareHide:t.compare} ↗</button>:onSite.length>=2?<Link prefetch={false} className="btn btn-primary" href={`/${locale}/compare?ids=${onSite.slice(0,3).join(',')}`}>{site.compareOnSite}</Link>:<button className="btn btn-primary" type="button" onClick={()=>openDetail(cards[0].id)}>{t.more} ↗</button>}
      {r.share?.r?<button type="button" className="btn btn-ghost" onClick={share}>{t.share}</button>:null}
    </div>:null}
    <FmcNextSteps key={r.result_id} locale={locale} leadsOn={leadsEnabled&&!cards.some(c=>isCeoConfirmedSlug(W[c?.id]))} emailOn={leadEmail} mode={r.mode??null} resultId={r.result_id??null} shareR={r.share?.r??null}
      onRefine={onEdit} cars={cards.filter(c=>c?.id).map(c=>({id:c.id,label:plain(c.name?.text||c.name?.html||[c.brand,c.model].filter(Boolean).join(' ')||c.id),slug:W[c.id]??null}))}/>
    {sheet&&sheetHtml?<dialog className="fmc-sheet fmc-sheet-v3" ref={dialogRef} aria-labelledby="fmc-sheet-h" onClose={()=>setSheet(null)} onCancel={()=>setSheet(null)}>
      <div className="fmc-sheet-panel"><div className="fmc-head"><h2 id="fmc-sheet-h">{sheetCar?<H html={sheetCar.name.html}/>:r.less.heading}</h2><button className="btn btn-ghost" type="button" onClick={closeDetail} aria-label={t.close}>×</button></div>
      {sheetCar?<><H as="p" className="price-big" html={sheetCar.price_range.html}/>{priceMeta(sheetCar)}{sheetCar.price_note?<H as="p" className="small" html={sheetCar.price_note.html}/>:null}</>:null}
      <H as="div" className="fmc-detail light" html={sheetHtml}/><p>{siteLink(sheet)}</p>
      {sheetCar&&PH[sheetCar.id]&&(PH[sheetCar.id]?.scope||PH[sheetCar.id]?.attribution)?<details className="fmc-image-source" open={sourceOpen}><summary>{t.image}</summary><ImageCredit image={PH[sheetCar.id]!} locale={locale}/></details>:null}
      </div></dialog>:null}
    {toast?<div className="fmc-toast" role="status">{toast}</div>:null}
  </div>;
}
