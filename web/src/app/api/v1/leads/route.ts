import { json, log, rateLimit, readJson } from '@/server/http/guard';
import { leadEmailEnabled, leadsEnabled } from '@/server/env';
import { saveRecord } from '@/server/leads/store';
import { leadAnswer } from '@/server/leads/answer';
import { buildAnswerEmail, sendAnswerEmail } from '@/server/leads/email';
import { SITE_URL } from '@/lib/seo';
import { ContactInput, LeadInput } from '@/lib/leads/contract';

export const dynamic = 'force-dynamic';

/* Buyer requests (official price / brochure / test drive) and contact messages.
   Feature-gated (FEATURE_LEADS + private Blob store). Values are stored once and never logged or sent to analytics. */
export async function POST(req: Request) {
  const limited = rateLimit(req, 'leads', 6); if (limited) return limited;
  if (!leadsEnabled()) { log('leads_gated', {}); return json({ error: 'leads_disabled' }, 503); }
  let raw: unknown;
  try { raw = await readJson(req, 8192); } catch { return json({ error: 'invalid_request' }, 400); }
  const kind = (raw as { kind?: unknown } | null)?.kind;
  const p = kind === 'contact' ? ContactInput.safeParse(raw) : LeadInput.safeParse(raw);
  if (!p.success) {
    const field = String(p.error.issues[0]?.path[0] ?? 'body');
    return json({ error: 'invalid_request', field }, 422);
  }
  const { hp, ...data } = p.data as typeof p.data & { hp?: string };
  if (hp) return json({ ok: true }, 200); // bot: accept silently, store nothing
  try {
    const id = await saveRecord(data.kind === 'contact' ? 'contact' : 'buyer', { ...data, ua_mobile: /Mobi/i.test(req.headers.get('user-agent') || '') });
    log('lead_saved', { kind: data.kind, source: data.source, locale: data.locale });
    // Buyer requests get an instant answer from the published car data (no generated text, no personal data in it).
    let answer = null;
    if (data.kind === 'buyer') { try { answer = leadAnswer(data.car_id, data.car_label, data.locale); } catch { answer = null; } }
    // Email copy only on the buyer's separate consent, to the address they typed. Logs carry no address or name.
    let emailed = false;
    if (data.kind === 'buyer' && answer && data.consent_email === true && data.email && leadEmailEnabled()) {
      try { emailed = await sendAnswerEmail(data.email, buildAnswerEmail(answer, data.locale, data.name, SITE_URL)); } catch { emailed = false; }
      log(emailed ? 'lead_email_sent' : 'lead_email_error', { source: data.source, locale: data.locale });
    }
    return json({ ok: true, id, answer, emailed }, 201);
  } catch (e) {
    log('lead_store_error', { kind: data.kind, code: (e as Error).message.slice(0, 40) });
    return json({ error: 'store_unavailable' }, 503);
  }
}
