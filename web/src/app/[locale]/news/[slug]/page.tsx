import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';
import { pageMeta } from '@/lib/seo';
import { showDrafts, siteUrl } from '@/lib/deploy-env';
import { content, type EditorialTable, type EditorialImage } from '@/server/cms/provider';

/* Body is an array of blocks: '## ' heading, '- ' list item (consecutive items form one list), otherwise a paragraph.
   Inline [text](/internal/path) renders a same-site link; anything else is plain text. */
function inline(text: string) {
  const out: ReactNode[] = []; let last = 0, k = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\((\/[^)\s]*)\)/g)) {
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push(<Link prefetch={false} key={k++} href={m[2]}>{m[1]}</Link>);
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function comparisonTable(table: EditorialTable, locale: Locale) {
  const label = locale === 'ar' ? 'جدول المقارنة' : 'Comparison table';
  const cell = { textAlign: 'start' as const, padding: '8px 6px', borderBlockEnd: '1px solid currentColor', overflowWrap: 'anywhere' as const, verticalAlign: 'top' as const };
  const dataCell = (i: number) => i === table.nowrapColumn ? { ...cell, whiteSpace: 'nowrap' as const, overflowWrap: 'normal' as const, fontVariantNumeric: 'tabular-nums' } : cell;
  const isGuideTable = table.nowrapColumn !== undefined;
  return <div key="comparison-table" className={isGuideTable ? 'ci-guide-wide-table' : undefined}>
  {isGuideTable && <p className="ci-guide-table-hint small">{locale === 'ar' ? 'حرّك الجدول يمين وشمال لعرض كل الأعمدة.' : 'Swipe sideways to see all columns.'}</p>}
  <div role="region" aria-label={label} tabIndex={0} style={{ maxWidth: '100%', minWidth: 0, overflowX: 'auto', marginBlock: 16 }}>
    <table style={{ width: '100%', minWidth: table.nowrapColumn !== undefined ? 620 : table.headers.length > 3 ? 470 : 0, borderCollapse: 'collapse', fontSize: '0.9em', ...(isGuideTable ? { tableLayout: 'fixed' as const } : {}) }}>
      <caption style={{ textAlign: 'start', marginBlockEnd: 8 }}>{table.caption}</caption>
      {isGuideTable && <colgroup>{[29, 16, 25, 30].map((width, i) => <col key={i} style={{ width: width + '%' }} />)}</colgroup>}
      <thead><tr>{table.headers.map((h, i) => <th key={i} scope="col" style={cell}>{h}</th>)}</tr></thead>
      <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((v, j) => j === 0 ? <th key={j} scope="row" style={cell}>{inline(v)}</th> : <td key={j} style={dataCell(j)}>{inline(v)}</td>)}</tr>)}</tbody>
    </table>
  </div>
  </div>;
}
function blocks(body: string[], locale: Locale, table?: EditorialTable) {
  const out: ReactNode[] = []; let items: string[] = [];
  const flush = () => { if (items.length) { out.push(<ul key={`u${out.length}`}>{items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>); items = []; } };
  body.forEach((p, i) => {
    if (p.startsWith('- ')) { items.push(p.slice(2)); return; }
    flush();
    if (p === '[[comparison-table]]' && table) { out.push(comparisonTable(table, locale)); return; }
    out.push(p.startsWith('## ') ? <h2 key={i}>{p.slice(3)}</h2> : <p key={i}>{inline(p)}</p>);
  });
  flush();
  return out;
}

function editorialImage(im: EditorialImage, locale: Locale, lead = false) {
  const photo = <img src={im.src} alt={im.alt[locale]} width={im.width ?? 1080} height={im.height ?? 1350}
    loading={lead ? undefined : 'lazy'} decoding="async" style={{ width: '100%', ...(lead && !im.press ? { maxWidth: 480 } : {}), height: 'auto', borderRadius: 12, ...(lead && !im.press ? { marginBlockEnd: 16 } : {}) }} />;
  if (!im.press) return photo;
  return <figure style={{ margin: 0, marginBlockEnd: 16, minWidth: 0 }} data-editorial-press-photo="true">
    {photo}
    <figcaption className="small" style={{ marginBlockStart: 6, overflowWrap: 'anywhere' }}>
      <strong>{im.press.scope[locale]}</strong><br />
      {locale === 'ar' ? 'الصورة: ' : 'Photo: '}<a href={im.press.sourceUrl} target="_blank" rel="noopener noreferrer"><bdi>{im.press.credit}</bdi></a>
      {' · '}<a href={im.press.termsUrl} target="_blank" rel="noopener noreferrer">{locale === 'ar' ? 'شروط الاستخدام الصحفي' : 'Press-use terms'}</a>
      <br />{im.press.changes[locale]}
    </figcaption>
  </figure>;
}

type P = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  const item = await content().get(slug);
  if (!isLocale(locale) || !item || (item.status !== 'published' && !showDrafts())) return {};
  return pageMeta(locale, `/news/${slug}`, item.seo?.title[locale] ?? item.title[locale], item.seo?.description[locale] ?? item.summary[locale], { noindex: item.status !== 'published', image: item.images?.[0]?.src, article: { publishedTime: item.publishedAt } });
}

export default async function Article({ params }: P) {
  const { locale: l, slug } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const item = await content().get(slug);
  if (!item || (item.status !== 'published' && !showDrafts())) notFound(); // drafts are never served in production
  const n = dict(locale).news;
  const base = siteUrl();
  const ld = {
    '@context': 'https://schema.org', '@type': item.type === 'news' ? 'NewsArticle' : 'Article',
    headline: item.title[locale], description: item.summary[locale], inLanguage: locale,
    datePublished: item.publishedAt ?? undefined,
    dateModified: item.updatedAt ?? item.publishedAt ?? undefined,
    image: (item.images ?? []).map(im => `${base}${im.src}`),
    mainEntityOfPage: `${base}/${locale}/news/${slug}`,
    author: { '@type': 'Organization', name: 'CarIndexed' },
    publisher: { '@type': 'Organization', name: 'CarIndexed', logo: { '@type': 'ImageObject', url: `${base}/brand/carindexed-logo-white-yellow.svg` } },
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: n.h1, item: `${base}/${locale}/news` },
      { '@type': 'ListItem', position: 2, name: item.title[locale], item: `${base}/${locale}/news/${slug}` },
    ],
  };
  return (
    <article className="wrap section prose" style={{ paddingBlockStart: 32 }}>
      {item.status === 'published' ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} /> : null}
      {item.status === 'published' ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs).replace(/</g, '\\u003c') }} /> : null}
      <nav className="breadcrumb"><Link prefetch={false} href={`/${locale}/news`}>{n.h1}</Link></nav>
      <div className="chips" style={{ marginBlockEnd: 12 }}>
        <span className="tag">{n.types[item.type]}</span>
        {item.status === 'draft' ? <span className="tag tag-draft">{n.draft}</span> : null}
      </div>
      <h1 className="h-page">{item.title[locale]}</h1>
      <p className="lede">{item.summary[locale]}</p>
      {item.images?.[0] ? editorialImage(item.images[0], locale, true) : null}
      {blocks(item.body[locale], locale, item.comparisonTable?.[locale])}
      <p>
        <Link prefetch={false} href={`/${locale}/find-my-car`}>{locale === 'ar' ? 'جرّب Find My Car' : 'Try Find My Car'}</Link>
        {' · '}
        <Link prefetch={false} href={`/${locale}/news`}>{locale === 'ar' ? 'كل الأخبار' : 'All news'}</Link>
      </p>
      {item.images && item.images.length > 1 ? (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', marginBlockStart: 20 }}>
          {item.images.slice(1).map(im => im.press ? <div key={im.src}>{editorialImage(im, locale)}</div> :
            <img key={im.src} src={im.src} alt={im.alt[locale]} width={1080} height={1350} loading="lazy" decoding="async" style={{ width: '100%', height: 'auto', borderRadius: 12 }} />)}
        </div>
      ) : null}
    </article>
  );
}
