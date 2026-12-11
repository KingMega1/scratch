import { notFound } from 'next/navigation';
import { listRecords, storeConfigured } from '@/server/leads/store';

/* Internal: newest buyer requests, contact messages and result feedback from the private Blob store.
   Same protection as /admin (middleware Basic auth; 404 without configured credentials). */
export default async function Leads() {
  if (!process.env.ADMIN_BASIC_AUTH_USER || !process.env.ADMIN_BASIC_AUTH_PASS) notFound();
  if (!storeConfigured()) return <div className="wrap section"><h1>Leads</h1><p>Lead store not connected (BLOB_READ_WRITE_TOKEN missing).</p></div>;
  const [buyer, contact, feedback] = await Promise.all([listRecords('buyer', 200), listRecords('contact', 100), listRecords('feedback', 300)]);
  const useful = feedback.filter(f => f.useful === true).length;
  const cell = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v === undefined || v === null ? '' : String(v));
  const cols = ['ts', 'source', 'locale', 'car_label', 'wants', 'name', 'phone', 'email', 'city', 'timing', 'consent_dealer'];
  return (
    <div className="wrap section" style={{ display: 'grid', gap: 24 }}>
      <h1>Leads</h1>
      <p><a href="/admin/leads/csv?kind=buyer">Buyer requests CSV</a> · <a href="/admin/leads/csv?kind=contact">Contact CSV</a> · <a href="/admin/leads/csv?kind=feedback">Feedback CSV</a></p>
      <p>Feedback: {feedback.length} answers, {useful} useful ({feedback.length ? Math.round((useful / feedback.length) * 100) : 0}%).</p>
      <h2>Buyer requests ({buyer.length})</h2>
      <div style={{ overflowX: 'auto' }}><table><thead><tr>{cols.map(c => <th key={c} style={{ textAlign: 'start' }}>{c}</th>)}</tr></thead>
        <tbody>{buyer.map(b => <tr key={String(b.id)}>{cols.map(c => <td key={c}>{cell(b[c])}</td>)}</tr>)}</tbody></table></div>
      <h2>Contact messages ({contact.length})</h2>
      <ul>{contact.map(m => <li key={String(m.id)}><b>{cell(m.ts)} · {cell(m.topic)}</b> {cell(m.name)} {cell(m.company)} {cell(m.phone)} {cell(m.email)}<br />{cell(m.message)}</li>)}</ul>
    </div>
  );
}
