'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';
import { growth } from '@/lib/i18n/growth';
import { track } from '@/lib/analytics/client';
import { CONSENT_VERSION, normalizeEgMobile, TOPICS } from '@/lib/leads/contract';

/* Contact / partnership form. Posts to /api/v1/leads (kind: contact). Values never go to analytics. */
export default function ContactForm({ locale, topic: initial }: { locale: Locale; topic: string }) {
  const g = growth(locale), c = g.contact, lf = g.lead;
  const [topic, setTopic] = useState(initial);
  const [err, setErr] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') || '').trim(), phone = String(fd.get('phone') || '').trim(), email = String(fd.get('email') || '').trim(), message = String(fd.get('message') || '').trim();
    const errs: Record<string, string> = {};
    if (name.length < 2) errs.name = lf.errName;
    const phoneOk = !phone || !!normalizeEgMobile(phone), emailOk = !email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if ((!phone && !email) || !phoneOk || !emailOk) errs.contact = c.errContact;
    if (message.length < 5) errs.message = c.errMessage;
    if (!fd.get('consent_contact')) errs.consent = lf.errConsent;
    setErr(errs);
    if (Object.keys(errs).length) { track('lead_error', { source: 'contact', code: Object.keys(errs)[0] }); return; }
    setState('sending');
    const res = await fetch('/api/v1/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      kind: 'contact', source: 'contact', locale, topic, name, phone, email, company: String(fd.get('company') || ''), message,
      consent_contact: true, consent_version: CONSENT_VERSION, page: location.pathname, hp: String(fd.get('company_website') || ''),
    }) }).catch(() => null);
    if (res?.ok) { setState('done'); track('lead_submit', { source: 'contact', wants: [topic] }); }
    else { setState('failed'); track('lead_error', { source: 'contact', code: res ? String(res.status) : 'network' }); }
  }
  if (state === 'done') return <p className="lead-done" role="status" data-lead-done="true">{c.done}</p>;
  return (
    <form className="lead-form" onSubmit={submit} noValidate data-lead-form="contact" style={{ maxWidth: 640 }}>
      <div className="field"><label htmlFor="cf-topic">{c.topic}</label>
        <select id="cf-topic" value={topic} onChange={e => setTopic(e.target.value)}>{TOPICS.map(t => <option key={t} value={t}>{c.topics[t]}</option>)}</select></div>
      <div className="lead-grid">
        <div className="field"><label htmlFor="cf-name">{lf.name}</label><input id="cf-name" name="name" autoComplete="name" maxLength={80} aria-invalid={!!err.name} />
          {err.name ? <p className="field-err">{err.name}</p> : null}</div>
        {topic === 'business' ? <div className="field"><label htmlFor="cf-company">{c.company}</label><input id="cf-company" name="company" autoComplete="organization" maxLength={120} /></div> : null}
        <div className="field"><label htmlFor="cf-phone">{lf.phone}</label><input id="cf-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="01XXXXXXXXX" maxLength={24} aria-invalid={!!err.contact} /></div>
        <div className="field"><label htmlFor="cf-email">{lf.email}</label><input id="cf-email" name="email" type="email" autoComplete="email" dir="ltr" maxLength={160} aria-invalid={!!err.contact} /></div>
      </div>
      <p className={err.contact ? 'field-err' : 'small'}>{err.contact || c.contactLine}</p>
      <div className="field"><label htmlFor="cf-message">{c.message}</label><textarea id="cf-message" name="message" rows={5} maxLength={2000} aria-invalid={!!err.message} />
        {err.message ? <p className="field-err">{err.message}</p> : null}</div>
      <div className="lead-hp" aria-hidden="true"><label>Website<input name="company_website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="check-line"><input type="checkbox" name="consent_contact" aria-invalid={!!err.consent} /> <span>{c.consent}</span></label>
      {err.consent ? <p className="field-err">{err.consent}</p> : null}
      <p className="small">{lf.privacy} <Link prefetch={false} className="link" href={`/${locale}/privacy`}>{lf.privacyLink}</Link>.</p>
      <div><button className="btn btn-primary" type="submit" disabled={state === 'sending'}>{state === 'sending' ? lf.sending : c.submit}</button></div>
      {state === 'failed' ? <p className="field-err" role="alert">{lf.errSend}</p> : null}
    </form>
  );
}
