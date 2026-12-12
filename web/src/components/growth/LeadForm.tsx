'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import { growth } from '@/lib/i18n/growth';
import { track } from '@/lib/analytics/client';
import { CONSENT_VERSION, normalizeEgMobile, TIMINGS, WANTS } from '@/lib/leads/contract';
import { price as fmtPrice } from '@/lib/format';

type Answer = {
  label: string; href: string | null;
  price: { kind: 'official' | 'market' | 'range' | 'none'; value: number | null; min: number | null; max: number | null; modelYear: number | null };
  brochure: { url: string; issuer: string | null } | null;
};

/* Buyer request: official price + brochure, test drive, financing. Posts to /api/v1/leads only.
   Name, mobile and email never go to analytics (only source, wants and error codes). Consent to be contacted is
   required and unticked by default; passing the request to a dealer is a separate optional consent. */
type Car = { id: string; label: string };
export default function LeadForm({ locale, source, cars, resultId = null, shareR = null, emailOn = false }: {
  locale: Locale; source: 'fmc' | 'car_page'; cars: Car[]; resultId?: string | null; shareR?: string | null; emailOn?: boolean;
}) {
  const c = growth(locale).lead;
  const [carId, setCarId] = useState(cars[0]?.id ?? '');
  const [wants, setWants] = useState<string[]>(['price']);
  const [err, setErr] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [emailed, setEmailed] = useState(false);
  const started = useRef(false);
  useEffect(() => { track('lead_form_view', { source }); }, [source]);
  const start = () => { if (!started.current) { started.current = true; track('lead_form_start', { source }); } };
  const toggle = (w: string) => { start(); setWants(x => (x.includes(w) ? x.filter(y => y !== w) : [...x, w])); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') || '').trim(), phone = String(fd.get('phone') || '');
    const errs: Record<string, string> = {};
    if (name.length < 2) errs.name = c.errName;
    if (!normalizeEgMobile(phone)) errs.phone = c.errPhone;
    if (!wants.length) errs.wants = c.errWant;
    if (!fd.get('consent_contact')) errs.consent = c.errConsent;
    const wantsEmail = emailOn && !!fd.get('consent_email');
    if (wantsEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fd.get('email') || '').trim())) errs.email = c.errEmail;
    setErr(errs);
    if (Object.keys(errs).length) { track('lead_error', { source, code: Object.keys(errs)[0] }); return; }
    setState('sending');
    const car = cars.find(x => x.id === carId) ?? cars[0];
    const body = {
      kind: 'buyer', source, locale, car_id: car.id, car_label: car.label, wants, name, phone,
      email: String(fd.get('email') || ''), city: String(fd.get('city') || ''), timing: (fd.get('timing') as string) || undefined,
      consent_contact: true, consent_dealer: !!fd.get('consent_dealer'), consent_email: wantsEmail, consent_version: CONSENT_VERSION,
      result_id: resultId, share_r: shareR, other_ids: cars.filter(x => x.id !== car.id).map(x => x.id).slice(0, 6),
      page: location.pathname, hp: String(fd.get('company_website') || ''),
    };
    const res = await fetch('/api/v1/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    if (res?.ok) {
      const j = await res.json().catch(() => ({})) as { answer?: Answer | null; emailed?: boolean };
      setAnswer(j.answer ?? null); setEmailed(!!j.emailed); setState('done');
      track('lead_submit', { source, wants, timing: body.timing ?? null, dealer_ok: body.consent_dealer, model_id: car.id, answered: !!j.answer, email_ok: wantsEmail, emailed: !!j.emailed });
    } else { setState('failed'); const j = res ? await res.json().catch(() => ({})) : {}; track('lead_error', { source, code: (j as { field?: string; error?: string }).field || (j as { error?: string }).error || 'network' }); }
  }

  if (state === 'done') {
    if (!answer) return <p className="lead-done" role="status" data-lead-done="true">{c.done}</p>;
    const p = answer.price;
    const yr = p.modelYear ? ` (${c.ansYear} ${p.modelYear})` : '';
    const priceLine = p.kind === 'official' || p.kind === 'market' ? `${p.kind === 'official' ? c.ansOfficial : c.ansMarket} ${fmtPrice(p.value!, locale)}${yr}`
      : p.kind === 'range' ? `${c.ansRange} ${fmtPrice(p.min!, locale)}${p.max != null && p.max !== p.min ? ` – ${fmtPrice(p.max, locale)}` : ''}${yr}`
      : c.ansNone;
    return (
      <div className="lead-done" role="status" data-lead-done="true" data-lead-answer="true">
        <p><strong>{c.ansH} {answer.label}</strong></p>
        <ul className="lead-answer">
          <li data-answer-price={p.kind}>{priceLine}</li>
          <li>{answer.brochure
            ? <a href={answer.brochure.url} target="_blank" rel="noopener noreferrer" onClick={() => track('lead_answer_click', { source, link: 'brochure' })}>{c.ansBrochure}</a>
            : c.ansNoBrochure}</li>
          {answer.href ? <li><Link prefetch={false} href={answer.href} onClick={() => track('lead_answer_click', { source, link: 'car_page' })}>{c.ansPage}</Link></li> : null}
        </ul>
        {emailed ? <p className="small" data-lead-emailed="true">{c.mailSent}</p> : null}
        <p className="small">{c.done}</p>
      </div>
    );
  }
  return (
    <form className="lead-form" onSubmit={submit} onFocus={start} noValidate data-lead-form={source}>
      {cars.length > 1 ? (
        <div className="field"><label htmlFor={`lf-car-${source}`}>{c.car}</label>
          <select id={`lf-car-${source}`} value={carId} onChange={e => setCarId(e.target.value)}>{cars.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
      ) : null}
      <fieldset className="lead-wants" aria-describedby={err.wants ? `lf-wants-e-${source}` : undefined}>
        <legend className="field-legend">{c.want}</legend>
        <div className="chips">{WANTS.map(w => <button key={w} type="button" className="chip" aria-pressed={wants.includes(w)} onClick={() => toggle(w)}>{c.wants[w]}</button>)}</div>
        {err.wants ? <p id={`lf-wants-e-${source}`} className="field-err">{err.wants}</p> : null}
      </fieldset>
      <div className="lead-grid">
        <div className="field"><label htmlFor={`lf-name-${source}`}>{c.name}</label>
          <input id={`lf-name-${source}`} name="name" autoComplete="name" maxLength={80} aria-invalid={!!err.name} aria-describedby={err.name ? `lf-name-e-${source}` : undefined} />
          {err.name ? <p id={`lf-name-e-${source}`} className="field-err">{err.name}</p> : null}</div>
        <div className="field"><label htmlFor={`lf-phone-${source}`}>{c.phone}</label>
          <input id={`lf-phone-${source}`} name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="01XXXXXXXXX" maxLength={24} aria-invalid={!!err.phone} aria-describedby={err.phone ? `lf-phone-e-${source}` : undefined} />
          {err.phone ? <p id={`lf-phone-e-${source}`} className="field-err">{err.phone}</p> : null}</div>
        <div className="field"><label htmlFor={`lf-email-${source}`}>{c.email}</label>
          <input id={`lf-email-${source}`} name="email" type="email" autoComplete="email" dir="ltr" maxLength={160} aria-invalid={!!err.email} aria-describedby={err.email ? `lf-email-e-${source}` : undefined} />
          {err.email ? <p id={`lf-email-e-${source}`} className="field-err">{err.email}</p> : null}</div>
        <div className="field"><label htmlFor={`lf-city-${source}`}>{c.city}</label>
          <input id={`lf-city-${source}`} name="city" autoComplete="address-level2" maxLength={60} /></div>
        <div className="field"><label htmlFor={`lf-timing-${source}`}>{c.timing}</label>
          <select id={`lf-timing-${source}`} name="timing" defaultValue=""><option value="">—</option>{TIMINGS.map(t => <option key={t} value={t}>{c.timings[t]}</option>)}</select></div>
      </div>
      <div className="lead-hp" aria-hidden="true"><label>Website<input name="company_website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="check-line"><input type="checkbox" name="consent_contact" aria-invalid={!!err.consent} /> <span>{c.consent}</span></label>
      {err.consent ? <p className="field-err">{err.consent}</p> : null}
      {emailOn ? <label className="check-line"><input type="checkbox" name="consent_email" /> <span>{c.consentEmail}</span></label> : null}
      <label className="check-line"><input type="checkbox" name="consent_dealer" /> <span>{c.consentDealer}</span></label>
      <p className="small">{c.privacy} <Link prefetch={false} className="link" href={`/${locale}/privacy`}>{c.privacyLink}</Link>.</p>
      <div><button className="btn btn-primary" type="submit" disabled={state === 'sending'}>{state === 'sending' ? c.sending : c.submit}</button></div>
      {state === 'failed' ? <p className="field-err" role="alert">{c.errSend}</p> : null}
    </form>
  );
}
