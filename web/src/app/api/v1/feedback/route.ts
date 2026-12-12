import { json, log, rateLimit, readJson } from '@/server/http/guard';
import { saveRecord, storeConfigured } from '@/server/leads/store';
import { FeedbackInput } from '@/lib/leads/contract';

export const dynamic = 'force-dynamic';

/* "Were these results useful?" No personal data: a yes/no, fixed reason codes and the result id.
   Also tracked as the fmc_feedback analytics event on the client; this copy is kept for the weekly review. */
export async function POST(req: Request) {
  const limited = rateLimit(req, 'feedback', 10); if (limited) return limited;
  let raw: unknown;
  try { raw = await readJson(req, 2048); } catch { return json({ error: 'invalid_request' }, 400); }
  const p = FeedbackInput.safeParse(raw);
  if (!p.success) return json({ error: 'invalid_request' }, 422);
  if (!storeConfigured()) { log('feedback_unstored', { useful: p.data.useful }); return json({ ok: true, stored: false }, 202); }
  try {
    await saveRecord('feedback', p.data);
    return json({ ok: true, stored: true }, 201);
  } catch (e) {
    log('feedback_store_error', { code: (e as Error).message.slice(0, 40) });
    return json({ ok: true, stored: false }, 202);
  }
}
