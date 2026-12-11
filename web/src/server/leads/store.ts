import 'server-only';
import { put, list, get } from '@vercel/blob';

/* Lead / contact / feedback storage: a private Vercel Blob store connected to the project (BLOB_READ_WRITE_TOKEN).
   One JSON object per record: {kind}/{YYYY-MM-DD}/{iso-ts}-{id}.json. Nothing is public; reads need the token
   (the /admin/leads view behind Basic auth, or the Vercel dashboard Storage tab).
   Without a token the store reports "unconfigured" and callers must fail visibly, never pretend success. */
export type RecordKind = 'buyer' | 'contact' | 'feedback';

export function storeConfigured(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

export async function saveRecord(kind: RecordKind, rec: Record<string, unknown>): Promise<string> {
  if (!storeConfigured()) throw new Error('store_unconfigured');
  const ts = new Date().toISOString();
  const rid = (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)).slice(0, 12);
  const path = `${kind}/${ts.slice(0, 10)}/${ts.replace(/[:.]/g, '-')}-${rid}.json`;
  // Hard cap so a visitor never waits on a slow or unreachable store (the SDK retries internally).
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, rej) => { timer = setTimeout(() => { ctrl.abort(); rej(new Error('store_timeout')); }, 8000); });
  try {
    await Promise.race([put(path, JSON.stringify({ id: rid, ts, kind, ...rec }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: false, abortSignal: ctrl.signal }), timeout]);
  } finally { clearTimeout(timer); }
  return rid;
}

/* Newest first, up to `limit` records of one kind (admin view). */
export async function listRecords(kind: RecordKind, limit = 200): Promise<Record<string, unknown>[]> {
  if (!storeConfigured()) return [];
  const blobs: { pathname: string }[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: `${kind}/`, cursor, limit: 1000 });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && blobs.length < 5000);
  blobs.sort((a, b) => (a.pathname < b.pathname ? 1 : -1));
  const out: Record<string, unknown>[] = [];
  for (const b of blobs.slice(0, limit)) {
    const r = await get(b.pathname, { access: 'private' }).catch(() => null);
    if (!r?.stream) continue;
    try { out.push(JSON.parse(await new Response(r.stream).text())); } catch { /* skip unreadable */ }
  }
  return out;
}
