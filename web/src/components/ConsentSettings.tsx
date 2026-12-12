'use client';
import { CONSENT_OPEN_EVENT } from '@/lib/consent';

export default function ConsentSettings({ label }: { label: string }) {
  return <button type="button" className="gf-link" onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>{label}</button>;
}
