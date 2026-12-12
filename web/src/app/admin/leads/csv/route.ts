import { listRecords, type RecordKind } from '@/server/leads/store';

export const dynamic = 'force-dynamic';
/* CSV export for the admin leads view. Protected by the /admin middleware (Basic auth; 404 without credentials). */
export async function GET(req: Request) {
  if (!process.env.ADMIN_BASIC_AUTH_USER || !process.env.ADMIN_BASIC_AUTH_PASS) return new Response('Not found', { status: 404 });
  const k = new URL(req.url).searchParams.get('kind');
  const kind: RecordKind = k === 'contact' || k === 'feedback' ? k : 'buyer';
  const rows = await listRecords(kind, 5000);
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  // Prefix cells that a spreadsheet would treat as a formula.
  const esc = (v: unknown) => { let s = Array.isArray(v) ? v.join('|') : v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const csv = [keys.join(','), ...rows.map(r => keys.map(k2 => esc(r[k2])).join(','))].join('\n');
  return new Response('﻿' + csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="carindexed-${kind}.csv"`, 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
