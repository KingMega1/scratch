import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { growth } from '@/lib/i18n/growth';
import { pageMeta } from '@/lib/seo';

type P = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const a = growth(locale).about;
  return pageMeta(locale, '/about', a.title, a.desc);
}

/* About: why we exist, what we offer buyers (B2C) and brands/dealers (B2B), how we differ, how we make money. */
export default async function AboutPage({ params }: P) {
  const { locale: l } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const a = growth(locale).about, L = (p: string) => `/${locale}${p}`;
  const org = { '@context': 'https://schema.org', '@type': 'Organization', name: 'CarIndexed', url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://carindexed.com'}/${locale}`, description: a.lede, areaServed: 'EG' };
  return (
    <article className="wrap section about" style={{ paddingBlockStart: 32 }} data-page="about">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(org).replace(/</g, '\\u003c') }} />
      <h1 className="h-page">{a.title}</h1>
      <p className="lede">{a.lede}</p>
      <p><Link prefetch={false} className="btn btn-primary" href={L('/find-my-car')} data-cta="about_fmc">{a.startFmc}</Link></p>

      <section className="about-sec" aria-labelledby="ab-why"><h2 id="ab-why" className="h-section">{a.whyH}</h2>
        <div className="prose">{a.why.map((p, i) => <p key={i}>{p}</p>)}</div></section>

      <section className="about-sec" aria-labelledby="ab-b2c" id="buyers"><h2 id="ab-b2c" className="h-section">{a.b2cH}</h2>
        <div className="about-grid">{a.b2c.map(([h, b]) => <div key={h} className="card"><h3 className="h3">{h}</h3><p>{b}</p></div>)}</div></section>

      <section className="about-sec" aria-labelledby="ab-b2b" id="business"><h2 id="ab-b2b" className="h-section">{a.b2bH}</h2>
        <p>{a.b2bLede}</p>
        <div className="about-grid">{a.b2b.map(([h, b]) => <div key={h} className="card"><h3 className="h3">{h}</h3><p>{b}</p></div>)}</div>
        <p><Link prefetch={false} className="btn btn-dark" href={`${L('/contact')}?topic=business`} data-cta="about_b2b">{a.b2bCta}</Link></p></section>

      <section className="about-sec" aria-labelledby="ab-diff"><h2 id="ab-diff" className="h-section">{a.diffH}</h2>
        <div className="about-grid">{a.diff.map(([h, b]) => <div key={h} className="card"><h3 className="h3">{h}</h3><p>{b}</p></div>)}</div></section>

      <section className="about-sec" aria-labelledby="ab-money"><h2 id="ab-money" className="h-section">{a.moneyH}</h2>
        <div className="prose"><p>{a.money}</p></div></section>

      <section className="about-sec" aria-labelledby="ab-more"><h2 id="ab-more" className="h-section">{a.linksH}</h2>
        <div className="chips">
          <Link prefetch={false} className="chip" href={L('/methodology')}>{a.method}</Link>
          <Link prefetch={false} className="chip" href={L('/independence')}>{a.independence}</Link>
          <Link prefetch={false} className="chip" href={L('/contact')}>{a.contact}</Link>
        </div></section>
    </article>
  );
}
