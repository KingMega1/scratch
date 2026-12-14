'use client';
import { useEffect, useRef, useState } from 'react';
import { CONSENT_CHANGE_EVENT, parseConsent } from '@/lib/consent';

declare global { interface Window { adsbygoogle?: unknown[] } }
const SCRIPT_ID = 'ci-adsbygoogle';

/* One Google AdSense unit. Nothing renders, and the AdSense script is not requested, until the visitor has said
   yes to advertising cookies. The script is added once, only on pages that place a unit, so pages without units
   (Find My Car, forms, Compare) never load it. client/slot null = preview placeholder (no network request). */
export default function AdSlot({ client, slot, label, placeholder, area }: {
  client: string | null; slot: string | null; label: string; placeholder: string; area: string;
}) {
  const [allowed, setAllowed] = useState(false);
  const pushed = useRef(false);
  useEffect(() => {
    const read = () => setAllowed(!!parseConsent(document.cookie)?.ads);
    read();
    window.addEventListener(CONSENT_CHANGE_EVENT, read);
    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, read);
  }, []);
  useEffect(() => {
    if (!allowed || !client || !slot || pushed.current) return;
    if (!document.getElementById(SCRIPT_ID)) {
      const s = document.createElement('script');
      s.id = SCRIPT_ID; s.async = true; s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      document.head.appendChild(s);
    }
    pushed.current = true;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* blocked by the browser: leave the space empty */ }
  }, [allowed, client, slot]);

  if (!allowed) return null;
  return (
    <aside className="ad-slot" aria-label={label} data-ad-area={area} data-ad-mode={client && slot ? 'live' : 'placeholder'}>
      <div className="ad-label small">{label}</div>
      {client && slot
        ? <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
        : <div className="ad-placeholder small">{placeholder}</div>}
    </aside>
  );
}
