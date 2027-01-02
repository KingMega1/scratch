'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import { growth } from '@/lib/i18n/growth';
import { track } from '@/lib/analytics/client';
import { FB_REASONS } from '@/lib/leads/contract';
import LeadForm from './LeadForm';

/* The last block of a Find My Car result: request (official price, brochure, test drive), keep/share, feedback.
   Site-owned (P5) copy; the P1 result above it is unchanged. */
type Car = { id: string; label: string; slug: string | null };
export default function FmcNextSteps({ locale, leadsOn, emailOn = false, cars, resultId, shareR, mode, onRefine }: {
  locale: Locale; leadsOn: boolean; emailOn?: boolean; cars: Car[]; resultId: string | null; shareR: string | null; mode: string | null; onRefine?:()=>void;
}) {
  const g = growth(locale).next;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { track('fmc_next_view', { result_id: resultId, leads_on: leadsOn }); }, [resultId, leadsOn]);
  const url = () => `${location.origin}${location.pathname}${shareR ? `?r=${shareR}` : ''}`;
  const names = cars.slice(0, 3).map(c => c.label).join(' · ');
  const wa = () => { track('share_click', { channel: 'whatsapp' }); window.open(`https://wa.me/?text=${encodeURIComponent(`${g.shareText} ${names}\n${url()}`)}`, '_blank', 'noopener'); };
  const copy = () => {
    track('share_click', { channel: 'copy' });
    (navigator.clipboard ? navigator.clipboard.writeText(url()) : Promise.reject()).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }).catch(() => window.prompt('', url()));
  };
  const print = () => { track('share_click', { channel: 'print' }); window.print(); };
  const hero = cars[0];
  return (
    <section className="fmc-next" aria-labelledby="fmc-next-h" data-fmc-next="true">
      <h2 id="fmc-next-h" className="h3">{g.h}</h2>


      <div className="note-card fmc-next-request" data-fmc-request={leadsOn ? 'on' : 'off'} hidden={!leadsOn}>
        <h3>{g.requestH}</h3>
        {leadsOn ? <>
          <p className="small">{g.requestBody}</p>
          {open
            ? <LeadForm locale={locale} source="fmc" cars={cars.map(c => ({ id: c.id, label: c.label }))} resultId={resultId} shareR={shareR} emailOn={emailOn} />
            : <div><button className="btn btn-primary" type="button" onClick={() => { setOpen(true); track('cta_click', { cta: 'fmc_request' }); }}>{g.requestCta}</button></div>}
        </> : <p className="small">{g.requestOff}</p>}
        {hero?.slug ? <p className="small"><Link prefetch={false} className="link" href={`/${locale}/cars/${hero.slug}`} onClick={() => track('cta_click', { cta: 'fmc_next_car_page' })}>{hero.label}</Link>: {g.carPage}</p> : null}
      </div>

      <div className="note-card fmc-next-share">
        <h3>{g.shareH}</h3>
        <div className="chips">
          <button className="btn btn-ghost btn-sm" type="button" onClick={wa} data-share="whatsapp">{g.whatsapp}</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={copy} data-share="copy">{copied ? g.copied : g.copy}</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={print} data-share="print">{g.print}</button>
        </div>
      </div>

      <Feedback locale={locale} resultId={resultId} heroId={hero?.id ?? null} mode={mode} onRefine={onRefine}/>
    </section>
  );
}

function Feedback({ locale, resultId, heroId, mode, onRefine }: { locale: Locale; resultId: string | null; heroId: string | null; mode: string | null; onRefine?:()=>void }) {
  const g = growth(locale).next;
  const [useful, setUseful] = useState<boolean | 'partial' | null>(null);
  const [reasons, setReasons] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const send = (u: boolean, rs: string[]) => {
    track('fmc_feedback', { useful: u, reasons: rs, hero_id: heroId });
    fetch('/api/v1/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ locale, useful: u, reasons: rs, result_id: resultId, hero_id: heroId, mode }) }).catch(() => undefined);
    setSent(true);
  };
  if (sent) return <div className="note-card fmc-feedback" data-fmc-feedback="sent"><p role="status">{g.fbThanks}</p></div>;
  return (
    <div className="note-card fmc-feedback" data-fmc-feedback="open">
      <h3>{locale==='ar'?'الاختيارات قريبة من توقعاتك؟':'Are these options close to what you expected?'}</h3>
      <div className="chips">
        <button className="chip" type="button" aria-pressed={useful === true} onClick={() => send(true, [])}>{g.fbYes}</button>
        {onRefine?<button className="chip" type="button" aria-pressed={useful==='partial'} onClick={()=>setUseful('partial')}>{locale==='ar'?'جزئياً':'Partly'}</button>:null}
        <button className="chip" type="button" aria-pressed={useful === false} onClick={() => setUseful(false)}>{g.fbNo}</button>
      </div>
      {(useful===false||useful==='partial')&&onRefine?<div><button className="btn btn-primary btn-sm" type="button" onClick={onRefine}>{locale==='ar'?'عدّل طلبك':'Refine requirements'}</button></div>:null}
      {useful === false ? <>
        <p className="small">{g.fbWhy}</p>
        <div className="chips">{FB_REASONS.map(r => <button key={r} className="chip" type="button" aria-pressed={reasons.includes(r)} onClick={() => setReasons(x => (x.includes(r) ? x.filter(y => y !== r) : [...x, r]))}>{g.fbReasons[r]}</button>)}</div>
        <div><button className="btn btn-dark btn-sm" type="button" onClick={() => send(false, reasons)}>{growth(locale).contact.submit}</button></div>
      </> : null}
    </div>
  );
}
