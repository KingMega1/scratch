'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CONSENT_CHANGE_EVENT, CONSENT_OPEN_EVENT, parseConsent, serializeConsent } from '@/lib/consent';
import type { Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';

type View = 'hidden' | 'banner' | 'panel' | 'saved';
declare global { interface Window { dataLayer?: unknown[] } }

function updateGtag(analytics: boolean, ads: boolean | null) {
  window.dataLayer = window.dataLayer || [];
  // gtag consent commands must be pushed as an arguments object, not an array.
  // eslint-disable-next-line prefer-rest-params
  const gtag: (...a: unknown[]) => void = function () { window.dataLayer!.push(arguments); };
  gtag('consent', 'update', { analytics_storage: analytics ? 'granted' : 'denied' });
  if (ads != null) { const v = ads ? 'granted' : 'denied'; gtag('consent', 'update', { ad_storage: v, ad_user_data: v, ad_personalization: v }); }
}
/* Withdrawal: remove what analytics already stored. */
function clearAnalytics() {
  try { localStorage.removeItem('ci_anon'); } catch { /* storage unavailable */ }
  const parts = location.hostname.split('.');
  const domains = ['', ...parts.slice(0, -1).map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim();
    if (name === '_ga' || name.startsWith('_ga_') || name === '_gid') for (const d of domains) document.cookie = `${name}=; path=/; max-age=0${d}`;
  }
}
/* Withdrawal: remove the first-party cookies Google AdSense sets on this site. */
function clearAds() {
  const parts = location.hostname.split('.');
  const domains = ['', ...parts.slice(0, -1).map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
  for (const c of document.cookie.split(';')) {
    const name = c.split('=')[0].trim();
    if (name === '__gads' || name === '__gpi' || name === '__eoi') for (const d of domains) document.cookie = `${name}=; path=/; max-age=0${d}`;
  }
}

/* ads: AdSense is switched on for this deployment, so the banner also asks about advertising. A choice saved before
   ads existed (no advertising part) brings the banner back once. */
export default function ConsentBanner({ locale, ads = false }: { locale: Locale; ads?: boolean }) {
  const t = dict(locale).consent;
  const [view, setView] = useState<View>('hidden');
  const [analytics, setAnalytics] = useState(false);
  const [adsOn, setAdsOn] = useState(false);
  useEffect(() => {
    const c = parseConsent(document.cookie);
    if (!c || (ads && c.ads === null)) setView('banner');
    const open = () => { const k = parseConsent(document.cookie); setAnalytics(!!k?.analytics); setAdsOn(!!k?.ads); setView('panel'); };
    window.addEventListener(CONSENT_OPEN_EVENT, open);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, open);
  }, [ads]);
  useEffect(() => {
    if (view !== 'saved') return;
    const id = setTimeout(() => setView('hidden'), 5000);
    return () => clearTimeout(id);
  }, [view]);

  function choose(yes: boolean, adsYes: boolean = yes) {
    const d = ads ? adsYes : null;
    try { document.cookie = serializeConsent({ analytics: yes, ads: d }, Date.now()); } catch { /* cookies blocked: ask again next visit */ }
    updateGtag(yes, d);
    if (!yes) clearAnalytics();
    if (d === false) clearAds();
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
    setView('saved');
  }

  if (view === 'hidden') return null;
  if (view === 'saved') return <div className="consent consent-toast" role="status">{t.saved}</div>;
  return (
    <section className="consent" aria-labelledby="consent-title" data-consent={view}>
      <div className="wrap">
        <h2 id="consent-title">{view === 'panel' ? t.panelTitle : t.title}</h2>
        <p>{view === 'panel' ? t.panelIntro : ads ? `${t.body} ${t.adsBody}` : t.body}</p>
        {view === 'panel' ? (
          <ul>
            <li><label><input type="checkbox" checked disabled /> <span>{t.essential}</span></label></li>
            <li><label><input type="checkbox" name="analytics" checked={analytics} onChange={e => setAnalytics(e.target.checked)} /> <span>{t.analytics}</span></label></li>
            {ads ? <li><label><input type="checkbox" name="ads" checked={adsOn} onChange={e => setAdsOn(e.target.checked)} /> <span>{t.ads}</span></label></li> : null}
          </ul>
        ) : null}
        <div className="consent-actions">
          {view === 'panel' ? <button type="button" className="btn btn-sm" onClick={() => choose(analytics, adsOn)}>{t.save}</button> : null}
          <button type="button" className="btn btn-sm" onClick={() => choose(true)}>{t.accept}</button>
          <button type="button" className="btn btn-sm" onClick={() => choose(false)}>{t.reject}</button>
          {view === 'banner' ? <button type="button" className="btn btn-sm" onClick={() => setView('panel')}>{t.choose}</button> : null}
          <Link prefetch={false} className="link" href={`/${locale}/privacy`}>{t.policy}</Link>
        </div>
      </div>
    </section>
  );
}
