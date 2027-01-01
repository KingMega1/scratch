import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';
import { pageMeta } from '@/lib/seo';
import { showDrafts } from '@/lib/deploy-env';
import { content, type ContentType } from '@/server/cms/provider';

type P = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return pageMeta(locale, '/news', dict(locale).news.h1, dict(locale).news.lede);
}
const TYPES: ContentType[] = ['news', 'guide', 'insight'];

export default async function News({ params, searchParams }: P) {
  const { locale: l } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const t = dict(locale), n = t.news;
  const sp = await searchParams;
  const type = TYPES.find(x => x === sp.type);
  const items = await content().list({ type, includeDrafts: showDrafts() });
  return (
    <div className="wrap section" style={{ paddingBlockStart: 32 }}>
      <h1 className="h-page">{n.h1}</h1>
      <p className="lede">{n.lede}</p>
      <nav className="chips" style={{ marginBlockEnd: 20 }} aria-label={n.h1}>
        <Link prefetch={false} className="chip" href={`/${locale}/news`} aria-current={!type ? 'true' : undefined}>{n.all}</Link>
        {TYPES.map(x => <Link prefetch={false} key={x} className="chip" href={`/${locale}/news?type=${x}`} aria-current={type === x ? 'true' : undefined}>{n.types[x]}</Link>)}
      </nav>
      {items.length ? (
        <div className="grid grid-3">{items.map(c => (
          <Link prefetch={false} key={c.slug} className="news-card" href={`/${locale}/news/${c.slug}`}>
            {c.images?.[0] ? <img src={c.images[0].src} alt={c.images[0].alt[locale]} width={c.images[0].width ?? 1080} height={c.images[0].height ?? 1350} loading="lazy" decoding="async" style={{ width: '100%', height: 'auto', borderRadius: 10 }} /> : null}
            {c.images?.[0]?.press ? <span className="small">{c.images[0].press.scope[locale]} · <bdi>{c.images[0].press.credit}</bdi></span> : null}
            <span className="tag">{n.types[c.type]}</span>
            {c.status === 'draft' ? <span className="tag tag-draft">{n.draft}</span> : null}
            <h2>{c.title[locale]}</h2><p>{c.summary[locale]}</p>
          </Link>
        ))}</div>
      ) : <div className="notice">{n.empty}</div>}
    </div>
  );
}
