import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';
import { pageMeta } from '@/lib/seo';
import { vehicles } from '@/server/vehicles/read-model';
import { adsConfig, leadEmailEnabled } from '@/server/env';

// about and contact have their own routes (app/[locale]/about, app/[locale]/contact).
const PAGES = ['methodology', 'independence', 'privacy', 'terms'] as const;
type Slug = (typeof PAGES)[number];
type P = { params: Promise<{ locale: string; page: string }> };

export function generateStaticParams() { return LOCALES.flatMap(locale => PAGES.map(page => ({ locale, page }))); }
export const dynamicParams = true; // unknown slugs -> notFound() below (avoids NoFallbackError log noise)

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, page } = await params;
  if (!isLocale(locale) || !PAGES.includes(page as Slug)) return {};
  const [title, body] = dict(locale).pages[page as Slug];
  return pageMeta(locale, `/${page}`, title, body.slice(0, 150), { noindex: page === 'privacy' || page === 'terms' });
}

export default async function StaticPage({ params }: P) {
  const { locale: l, page } = await params;
  if (!isLocale(l) || !PAGES.includes(page as Slug)) notFound();
  const locale = l as Locale;
  const [title, body] = dict(locale).pages[page as Slug];
  const meta = vehicles().meta();
  return (
    <article className="wrap section prose" style={{ paddingBlockStart: 32 }}>
      <h1 className="h-page">{title}</h1>
      <p>{body}</p>
      {page === 'independence' && adsConfig().mode !== 'off' ? <p>{dict(locale).ads.independence}</p> : null}
      {page === 'privacy' ? (
        <>
          {dict(locale).privacy.sections.map(([h, b]) => <section key={h}><h2>{h}</h2><p>{b}</p></section>)}
          {leadEmailEnabled() ? <section><h2>{dict(locale).privacy.email[0]}</h2><p>{dict(locale).privacy.email[1]}</p></section> : null}
          <h2>{locale === 'ar' ? 'الكوكيز وعدّ الزيارات' : 'Cookies and visit counting'}</h2>
          <p>{dict(locale).consent.policyCopy}</p><p>{dict(locale).privacy.ga}</p><p>{dict(locale).consent.visitCopy}</p>
          {adsConfig().mode !== 'off' ? <section><h2>{dict(locale).ads.privacy[0]}</h2><p>{dict(locale).ads.privacy[1]}</p></section> : null}
        </>
      ) : null}
      {page === 'methodology' ? (
        <>
          <p className="small tnum">{locale === 'ar' ? 'نسخة البيانات' : 'Data version'}: <bdi>{meta.registry_version}</bdi> · {locale === 'ar' ? 'لقطة' : 'Snapshot'}: <bdi>{meta.snapshot_id}</bdi></p>
          <p><Link prefetch={false} className="link" href={`/${locale}/market/catalog`}>{dict(locale).market.catalogCta}</Link></p>
        </>
      ) : null}
    </article>
  );
}
