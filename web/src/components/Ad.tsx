import AdSlot from '@/components/AdSlot';
import type { Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';
import { adsConfig } from '@/server/env';

/* Ad placement for content pages only: car pages (below the specs), news, and the market and catalog lists.
   Renders nothing unless FEATURE_ADSENSE is on. Never place on Find My Car, request forms or Compare. */
export default function Ad({ locale, area }: { locale: Locale; area: string }) {
  const a = adsConfig();
  if (a.mode === 'off') return null;
  const t = dict(locale).ads;
  return <AdSlot client={a.client} slot={a.slot} label={t.label} placeholder={t.placeholder} area={area} />;
}
