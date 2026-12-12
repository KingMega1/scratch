import 'server-only';
import { growth } from '@/lib/i18n/growth';
import { price as fmtPrice } from '@/lib/format';
import type { Locale } from '@/lib/i18n/config';
import type { LeadAnswer } from './answer';

/* Email copy of the instant answer, sent only when the buyer gave an email address AND ticked the separate
   "email me" consent. Same facts as the on-page answer (published car data, no generated text).
   Sender and reply-to are the site's own address; the API key comes from the environment and is never logged. */
export const LEAD_EMAIL_FROM = 'CarIndexed <hello@carindexed.com>';
export const LEAD_EMAIL_REPLY_TO = 'hello@carindexed.com';

const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));

export function buildAnswerEmail(a: LeadAnswer, locale: Locale, name: string, site: string) {
  const c = growth(locale).lead;
  const p = a.price;
  const yr = p.modelYear ? ` (${c.ansYear} ${p.modelYear})` : '';
  const priceLine = p.kind === 'official' || p.kind === 'market' ? `${p.kind === 'official' ? c.ansOfficial : c.ansMarket} ${fmtPrice(p.value!, locale)}${yr}`
    : p.kind === 'range' ? `${c.ansRange} ${fmtPrice(p.min!, locale)}${p.max != null && p.max !== p.min ? ` – ${fmtPrice(p.max, locale)}` : ''}${yr}`
    : c.ansNone;
  const page = a.href ? `${site.replace(/\/+$/, '')}${a.href}` : null;
  const subject = c.mailSubject.replace('{car}', a.label);
  const intro = c.mailIntro.replace('{name}', name).replace('{car}', a.label);
  const lines: { text: string; url?: string }[] = [
    { text: priceLine },
    a.brochure ? { text: c.ansBrochure, url: a.brochure.url } : { text: c.ansNoBrochure },
    ...(page ? [{ text: c.ansPage, url: page }] : []),
  ];
  const text = [intro, '', ...lines.map(l => `- ${l.text}${l.url ? `: ${l.url}` : ''}`), '', c.mailFooter].join('\n');
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const html = `<div dir="${dir}" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">`
    + `<p>${esc(intro)}</p><ul>`
    + lines.map(l => `<li>${l.url ? `<a href="${esc(l.url)}">${esc(l.text)}</a>` : esc(l.text)}</li>`).join('')
    + `</ul><p style="color:#555;font-size:13px">${esc(c.mailFooter)}</p></div>`;
  return { subject, text, html };
}

/* Resend REST API (no SDK dependency). Returns true only on a 2xx from the provider. */
export async function sendAnswerEmail(to: string, mail: { subject: string; text: string; html: string }): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: LEAD_EMAIL_FROM, to: [to], reply_to: LEAD_EMAIL_REPLY_TO, ...mail }),
    signal: AbortSignal.timeout(5000),
  });
  return res.ok;
}
