import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { growth } from '@/lib/i18n/growth';
import { dict } from '@/lib/i18n/dictionaries';
import { pageMeta } from '@/lib/seo';
import { leadsEnabled } from '@/server/env';
import { TOPICS } from '@/lib/leads/contract';
import ContactForm from '@/components/growth/ContactForm';

type P = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const c = growth(locale).contact;
  return pageMeta(locale, '/contact', c.title, c.desc);
}
export const dynamic = 'force-dynamic';

export default async function ContactPage({ params, searchParams }: P) {
  const { locale: l } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const c = growth(locale).contact;
  const sp = await searchParams;
  const topic = typeof sp.topic === 'string' && (TOPICS as readonly string[]).includes(sp.topic) ? sp.topic : 'buyer';
  const on = leadsEnabled();
  return (
    <article className="wrap section" style={{ paddingBlockStart: 32 }} data-page="contact" data-contact-form={on ? 'on' : 'off'}>
      <h1 className="h-page">{c.title}</h1>
      {on ? <><p className="lede">{c.lede}</p><ContactForm locale={locale} topic={topic} /></>
        : <p className="lede">{dict(locale).pages.contact[1]}</p>}
    </article>
  );
}
