import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';
import { date, monthLabel, num, price } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import { vehicles } from '@/server/vehicles/read-model';
import { alternatives } from '@/server/vehicles/query';
import { takes } from '@/server/take/provider';
import { content } from '@/server/cms/provider';
import { P2Brochures, P2Gallery, P2Specs, P2Warranty } from '@/components/p2content';
import { ImageCredit } from '@/components/ImageCredit';
import { CarCard, CarMedia, CarName, OfficialFigure, PriceFrom, PriceState, GaPriceScopeText, GaPowertrainUnknown, carNameText } from '@/components/car';
import brochures from '@data/registry/brochure-serving.release.json';
import TrackOnMount from '@/components/TrackOnMount';
import CarLeadCta from '@/components/growth/CarLeadCta';
import { growth } from '@/lib/i18n/growth';
import { leadEmailEnabled, leadsEnabled } from '@/server/env';
import type { PublicTrim } from '@/lib/vehicles/types';

type P = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() { return vehicles().all().flatMap(c => LOCALES.map(locale => ({ locale, slug: c.id }))); }
export const dynamicParams = true; // unknown slugs -> notFound()

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, slug } = await params;
  const car = vehicles().get(slug);
  if (!isLocale(locale) || !car) return {};
  return pageMeta(locale, `/cars/${car.id}`, carNameText(car, locale));
}

function TrimTable({ trims, locale }: { trims: PublicTrim[]; locale: Locale }) {
  const t = dict(locale), c = t.car;
  return (
    <div className="table-scroll" role="region" aria-label={c.grade} tabIndex={0}><table className="t">
      <thead><tr><th scope="col">{c.grade}</th><th scope="col" className="t-num">{c.priceCol}</th><th scope="col">{c.stateCol}</th><th scope="col" className="t-num">{t.v2.market}</th></tr></thead>
      <tbody>{trims.map(tr => (
        <tr key={tr.key} data-trim={tr.key} data-official-state={tr.official.state}>
          <td><bdi>{tr.label}</bdi></td>
          <td className="t-num"><OfficialFigure o={tr.official} locale={locale} /></td>
          <td>
            <PriceState state={tr.official.state} official={tr.official.isOfficial !== false} publishedReference={tr.official.publishedReference} gaScope={tr.official.gaScope} locale={locale} />
            {tr.official.sources.length ? (
              <ul className="src-list">{tr.official.sources.map((s, i) => (
                <li key={i}>{s.url ? <a href={s.url} rel="nofollow noopener noreferrer" target="_blank">{s.name}</a> : s.name} · {tr.official.gaScope ? (locale === 'ar' ? 'تاريخ القائمة: 1 يناير 2027' : 'Printed list date: 1 Jan 2027') : tr.official.sourceReportDate ? (locale === 'ar' ? `نُشر ${date(tr.official.sourceReportDate, locale)}، راجعناه ${date(s.observedAt, locale)}` : `Reported ${date(tr.official.sourceReportDate, locale)}; reviewed ${date(s.observedAt, locale)}`) : date(s.observedAt, locale)}{s.effectiveDate ? ` (${date(s.effectiveDate, locale)})` : ''}</li>
              ))}</ul>
            ) : null}
          </td>
          <td className="t-num">{tr.market ? <><span className="tnum">{price(tr.market.value, locale)}</span><div className="small">{tr.market.source} · {date(tr.market.observedAt, locale)}</div></> : '—'}</td>
        </tr>))}
      </tbody>
    </table></div>
  );
}

export default async function CarDetail({ params }: P) {
  const { locale: l, slug } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const car = vehicles().get(slug);
  if (!car) notFound();
  const t = dict(locale), c = t.car, v2 = t.v2;
  const meta = vehicles().meta();
  const brochure = brochures.entries.find(b => b.p1_id === car.p1Id);
  // CEO-confirmed presence only: no importer, price or offer evidence, so no price/test-drive request CTA.
  const leadsOn = leadsEnabled() && !car.marketPresence;
  const take = await takes().forModel(car.id);
  const alts = alternatives(car);
  const related = (await content().relatedTo(car.id)).slice(0, 3);
  const r = car.registrations;
  const monthly = r?.monthly.slice(-12) ?? [];
  const maxM = Math.max(1, ...monthly.map(x => x.count));
  const L = (p: string) => `/${locale}${p}`;
  const specRows: [string, React.ReactNode][] = [
    [c.spec.powertrain, car.priceFrom.gaScope ? <GaPowertrainUnknown locale={locale} /> : car.powertrains.length ? car.powertrains.map(p => t.pt[p]).join(' / ') : t.catalog.na],
    ...Object.entries(car.specs).map(([k, s]) => [c.spec[k] ?? k, <>{s.values.map((v, i) => <div key={i}><bdi>{v.value}</bdi>{s.multiple ? <span className="small"> · {v.sources.join(', ')}</span> : null}</div>)}</>] as [string, React.ReactNode]),
  ];

  // Customer-facing gap labels (RC1 + P2 RC2 codes). Internal media gaps (brochure/logo/hero) and unknown codes are never shown raw.
  const ar = locale === 'ar';
  const GAP: Record<string, string> = {
    NO_VERIFIED_PRICE: ar ? 'السعر لم يتم التحقق منه بعد.' : 'Price has not been verified yet.',
    NO_ACCEPTED_PRICE: ar ? 'السعر لم يتم التحقق منه بعد.' : 'Price has not been verified yet.',
    NO_VERIFIED_SPECS: ar ? 'المواصفات لم يتم التحقق منها بعد.' : 'Specifications have not been verified yet.',
    NO_ACCEPTED_SPECS: ar ? 'المواصفات لم يتم التحقق منها بعد.' : 'Specifications have not been verified yet.',
    NO_VERIFIED_WARRANTY: ar ? 'الضمان لم يتم التحقق منه بعد.' : 'Warranty has not been verified yet.',
    GENERATION_UNKNOWN: ar ? 'جيل الموديل لم يتم تأكيده بعد.' : 'Model generation has not been confirmed yet.',
    P2_ID_PENDING: ar ? 'بيانات الموديل التفصيلية قيد المراجعة.' : 'Detailed model evidence is under review.',
  };
  const gapItems = [...new Map(car.gaps.map(g => [GAP[g] ?? v2.gaps[g], g] as const).filter(([l]) => l).map(([l, g]) => [l, [g, l] as const])).values()];

  // P3 AT-42 item 5: an evidence-backed Take stays near the top; the empty placeholder moves below prices and specs.
  const takeSection = (
        <section className="cd-section" aria-labelledby="take-h" data-slot="carindex-take" data-bound={take ? 'true' : 'false'}>
          <h2 id="take-h" className="h-section">{c.takeH}</h2>
          {take ? (
            <div className="take-grid">
              <div className="card"><h3>{c.bestFor}</h3><ul>{take.bestFor.map(s => <li key={s.code}>{s.text[locale]}</li>)}</ul></div>
              <div className="card"><h3>{c.thinkTwice}</h3><ul>{take.thinkTwice.map(s => <li key={s.code}>{s.text[locale]}</li>)}</ul></div>
            </div>
          ) : <div className="slot-empty">{c.takePending}</div>}
        </section>
  );
  return (
    <div className="wrap section" style={{ paddingBlockStart: 24 }} data-model-id={car.id}>
      <TrackOnMount event="car_view" props={{ model_id: car.id }} />
      <nav className="breadcrumb" aria-label="breadcrumb"><Link prefetch={false} href={L('/cars')}>{t.nav.cars}</Link></nav>

      <section className="cd-hero" aria-labelledby="car-h">
        <div className="cd-media"><CarMedia car={car} locale={locale} eager sizes="(max-width: 900px) 100vw, 640px" /></div>
        <div className="cd-info">
          {car.priceFrom.state !== 'conflict' ? <PriceState state={car.priceFrom.state} official={car.priceFrom.isOfficial !== false} publishedReference={car.priceFrom.publishedReference} gaScope={car.priceFrom.gaScope} locale={locale} /> : null}
          <h1 id="car-h" className="h-page" style={{ margin: 0 }}><CarName car={car} locale={locale} /></h1>
          <p className="small" style={{ margin: 0 }}>{[car.priceFrom.gaScope ? null : car.powertrains.map(p => t.pt[p]).join(' / '), car.trims.length ? c.versions(car.trims.length) : null, car.priceFrom.modelYear ? `${v2.modelYear} ${car.priceFrom.modelYear}` : null].filter(Boolean).join(' · ')}</p>
          <div className="cd-price"><PriceFrom car={car} locale={locale} /></div>
          {car.priceFrom.gaScope ? <p className="small"><GaPowertrainUnknown locale={locale} /></p> : null}
          {car.marketPresence ? <p className="small" style={{ margin: 0 }} data-market-presence={car.marketPresence}>{t.ev.presence}</p> : null}
          {car.priceFrom.state === 'conflict' ? <p className="small" style={{ margin: 0 }}>{v2.conflictNote}</p> : null}
          {car.lastObserved && !car.priceFrom.gaScope ? <div className="small">{t.state.stale}: {date(car.lastObserved, locale)}</div> : null}
          <div className="cd-ctas">
            <Link prefetch={false} className="btn btn-primary" href={L(`/find-my-car?model=${encodeURIComponent(car.p1Id ?? car.id)}`)}>{c.fits}</Link>
            <Link prefetch={false} className="btn btn-ghost" href={L(`/compare?ids=${encodeURIComponent(car.id)}`)}>{c.compare}</Link>
            {leadsOn ? <a className="btn btn-ghost" href="#request" data-cta="car_request_jump">{growth(locale).carCta.cta}</a> : null}
          </div>
        </div>
      </section>
      {leadsOn ? <CarLeadCta locale={locale} carId={car.id} label={carNameText(car, 'en')} emailOn={leadEmailEnabled()} /> : null}
      {car.image ? <ImageCredit image={car.image} locale={locale} legacyLabel={c.photoNote} /> : null}
      {car.p2 ? <P2Gallery c={car.p2} locale={locale} name={carNameText(car, locale)} /> : null}

      {gapItems.length || !car.inSlice ? (
        <section className="cd-section notice" aria-labelledby="gaps-h">
          <h2 id="gaps-h" style={{ marginBlockStart: 0, fontSize: 18 }}>{v2.gapsH}</h2>
          <ul className="gap-list">
            {!car.inSlice ? <li>{v2.outOfSlice}</li> : null}
            {gapItems.map(([g, label]) => <li key={g}>{label}</li>)}
          </ul>
        </section>
      ) : null}

      {take ? takeSection : null}

      {car.offers?.length ? (
        <section className="cd-section notice" aria-labelledby="offer-h" data-offers={car.offers.length}>
          <h2 id="offer-h" className="h-section">{t.offer.h}</h2>
          {car.offers.map(o => {
            const from = date(o.validFrom, locale, new Date('2000-01-01T00:00:00Z'));
            return (
              <div key={o.id} data-offer-id={o.id} data-is-list-price="false">
                <p><span className="state state-market" data-price-kind="offer">{t.offer.label}</span></p>
                <p className="cd-price tnum">{o.trim ? t.offer.line(price(o.amount, locale), o.trim, from) : t.offer.lineNoTrim(price(o.amount, locale), from)}{o.modelYear ? <span className="small"> · {v2.modelYear} {o.modelYear}</span> : null}</p>
                {o.validTo ? <p className="small">{t.offer.until(date(o.validTo, locale, new Date('2000-01-01T00:00:00Z')))}</p> : null}
              </div>
            );
          })}
          <p className="small">{t.offer.note}</p>
        </section>
      ) : null}

      {car.datedDistributorPrice ? (
        <section className="cd-section notice" aria-labelledby="dated-list-h" data-dated-distributor-list="reference-only">
          <h2 id="dated-list-h" className="h-section">{ar ? 'قائمة أسعار الموزع — مرجع مؤرّخ' : 'Distributor price list — dated reference'}</h2>
          <p className="small"><bdi>{car.datedDistributorPrice.issuer} · {car.datedDistributorPrice.month}</bdi></p>
          <div className="table-scroll" role="region" tabIndex={0} aria-label={ar ? 'قائمة أسعار مؤرخة' : 'Dated price list'}><table className="t">
            <thead><tr><th scope="col">{c.grade}</th><th scope="col" className="t-num">{c.priceCol}</th></tr></thead>
            <tbody>{car.datedDistributorPrice.grades.map(g => <tr key={g.grade}><td><bdi>{g.grade}</bdi></td><td className="t-num tnum">{price(g.priceEgp, locale)}</td></tr>)}</tbody>
          </table></div>
          <p className="small">{ar ? 'القائمة منشورة في الشهر الموضّح؛ سنة الموديل وتاريخ السريان والتوافر والسعر الحالي غير مؤكدة. الأرقام دي مش أساس التوصيات أو ترتيب الأسعار.' : 'List published in the stated month; model year, effective date, availability and current price are unconfirmed. These figures do not feed recommendations or price ordering.'}</p>
        </section>
      ) : null}

      {car.historicalPriceReference ? (
        <section className="cd-section notice" data-historical-price-reference="reference-only" aria-labelledby="historic-price-h">
          <h2 id="historic-price-h" className="h-section">{ar ? 'أسعار منشورة وقت سابق — مرجع تاريخي' : 'Previously published prices — historical reference'}</h2>
          <p className="small">{date(car.historicalPriceReference.date, locale)} · {v2.modelYear} {car.historicalPriceReference.modelYear}</p>
          <div className="table-scroll" role="region" tabIndex={0} aria-label={ar ? 'الأسعار التاريخية' : 'Historical prices'}><table className="t">
            <thead><tr><th scope="col">{c.grade}</th><th scope="col" className="t-num">{c.priceCol}</th></tr></thead>
            <tbody>{car.historicalPriceReference.grades.map(g => <tr key={g.grade}><td>{car.historicalPriceReference!.startingOnly ? (ar ? 'سعر بداية منشور — الفئة غير مؤكدة' : 'Reported starting price — trim unconfirmed') : <bdi>{g.grade}</bdi>}</td><td className="t-num tnum">{price(g.priceEgp, locale)}</td></tr>)}</tbody>
          </table></div>
          <p className="small">{ar ? 'دي أسعار مرجعية منشورة بتاريخ سابق، مش أسعار حالية أو رسمية ومش ضمان للتوافر. الأرقام دي مش أساس التوصيات أو ترتيب الأسعار.' : 'These are historical published references, not current or official prices or a stock guarantee. They do not feed recommendations or price ordering.'}</p>
          {car.historicalPriceReference.sourceUrls.length ? <p className="small">{ar ? 'مصادر الأسعار المنشورة: ' : 'Published price sources: '}{car.historicalPriceReference.sourceUrls.map((u,i) => <span key={u}>{i ? ' · ' : ''}<a href={u} rel="nofollow noopener noreferrer" target="_blank">{ar ? 'مصدر ' : 'Source '}{i+1}</a></span>)}</p> : null}
          {car.historicalPriceReference.disagreement ? <p className="small">{ar ? 'تقرير آخر نشر سعرًا واحدًا فقط؛ القائمة الكاملة غير مؤكدة.' : 'A separate report named only one price; the complete list is unconfirmed.'}</p> : null}
        </section>
      ) : null}
      <section className="cd-section" aria-labelledby="prices-h">
        <h2 id="prices-h" className="h-section">{c.pricesH}{car.priceFrom.modelYear ? <span className="small"> · {v2.modelYear} {car.priceFrom.modelYear}</span> : null}</h2>
        {car.trims.length ? <TrimTable trims={car.trims} locale={locale} />
          : car.modelPrice ? <TrimTable trims={[{ key: 'model-level', label: c.modelLevelPrice, modelYear: car.priceFrom.modelYear, official: car.modelPrice, market: null }]} locale={locale} />
          : <div className="slot-empty">{c.noPrice}</div>}
        {car.priceFrom.gaScope ? <p className="small" data-ga-scope-note="true"><GaPriceScopeText scope={car.priceFrom.gaScope} locale={locale} />{ar ? ' · سنة الموديل وتاريخ السريان غير محددين. سعر الفئات خارج القائمة غير مؤكد.' : ' · Model year and effective date are not stated. Current prices for grades outside this list are not confirmed.'}</p> : null}
        {car.priceFrom.sourceReportDate ? <p className="small">{ar ? 'قائمة موزّع منشورة يوم 9 نوفمبر 2026، راجعناها يوم 30 ديسمبر 2026. تاريخ السريان غير مؤكد، ومش سعر حالي مؤكد أو ضمان للتوافر.' : 'Reported distributor list dated 9 Nov 2026; reviewed 30 Dec 2026. Effective date is not established; not a confirmed current price or stock guarantee.'}</p> : car.priceFrom.publishedReference ? <p className="small">{ar ? 'أسعار فئات موديل 2027 منشورة من أكثر من مصدر وتم التحقق منها في 31 ديسمبر 2026. مش قائمة رسمية أو ضمان للسعر الحالي والتوافر؛ اسأل الموزع.' : 'Published MY2027 grade prices corroborated across sources, checked 31 Dec 2026. Not an official list or a guarantee of current price or stock; confirm with the distributor.'}</p> : null}
        <p className="small">{v2.marketNote}</p>
        {car.otherCohorts.length ? (
          <details style={{ marginBlockStart: 12 }}>
            <summary className="link" style={{ cursor: 'pointer', minHeight: 44, display: 'flex', alignItems: 'center' }}>{v2.otherYears}</summary>
            {car.otherCohorts.map(co => (
              <div key={String(co.modelYear)} style={{ marginBlockStart: 12 }}>
                <h3 style={{ fontSize: 16 }}>{v2.modelYear} {co.modelYear ?? '—'}</h3>
                <TrimTable trims={co.trims} locale={locale} />
              </div>
            ))}
          </details>
        ) : null}
      </section>

      {car.changes.length ? (
        <section className="cd-section" aria-labelledby="chg-h">
          <h2 id="chg-h" className="h-section">{v2.changesH}</h2>
          <div className="table-scroll" role="region" aria-label={c.grade} tabIndex={0}><table className="t">
            <thead><tr><th scope="col">{c.dateCol}</th><th scope="col">{c.grade}</th><th scope="col" className="t-num">{locale === 'ar' ? 'من' : 'From'}</th><th scope="col" className="t-num">{locale === 'ar' ? 'إلى' : 'To'}</th><th scope="col">{v2.sources}</th></tr></thead>
            <tbody>{car.changes.slice(0, 12).map((x, i) => (
              <tr key={i}><td className="tnum">{date(x.effectiveDate, locale)}</td><td><bdi>{x.trim}</bdi>{x.modelYear ? <span className="small"> · {x.modelYear}</span> : null}</td>
                <td className="t-num tnum">{price(x.from, locale)}</td><td className="t-num tnum">{price(x.to, locale)}</td>
                <td className="small">{x.source} · {x.kind === 'stated' ? v2.stated : v2.observed}</td></tr>
            ))}</tbody>
          </table></div>
        </section>
      ) : null}

      <section className="cd-section" aria-labelledby="specs-h">
        <h2 id="specs-h" className="h-section">{c.specsH}</h2>
        {car.evidenceState === 'U11_IDENTITY_ONLY' && !car.p2?.specs.length ? <p className="slot-empty">{locale === 'ar' ? 'المواصفات لم يتم التحقق منها بعد.' : 'Specifications have not been verified yet.'}</p> : null}
        {car.priceFrom.gaScope ? <p className="small">{ar ? 'المواصفات العامة للموديل؛ مش تأكيد لمواصفات فئات GA المسعّرة.' : 'Model specifications are not a confirmation of equipment for the priced GA grades.'}</p> : null}
        {car.p2?.specs.length ? <P2Specs c={car.p2} locale={locale} lead={specRows.slice(0, 1)} />
          : <div className="spec-grid">{specRows.map(([k, v]) => <div className="spec" key={k}><div className="k">{k}</div><div className="v">{v}</div></div>)}</div>}
      </section>

      {take ? null : takeSection}

      {car.p2 ? <P2Warranty c={car.p2} locale={locale} /> : null}

      {car.p2?.brochures.length ? <P2Brochures c={car.p2} locale={locale} /> : brochure ? (
        <section className="cd-section" aria-labelledby="brochure-h" data-brochure-model-id={brochure.p1_id}>
          <h2 id="brochure-h" className="h-section">{locale === 'ar' ? 'كتالوج الموديل من نيسان مصر' : 'Model brochure from Nissan Egypt'}</h2>
          <a className="btn btn-ghost" href={brochure.url} target="_blank" rel="noopener noreferrer">{locale === 'ar' ? 'افتح الكتالوج الرسمي (PDF)' : 'Open official brochure (PDF)'}</a>
          <p className="small">{brochure.document_year ? (locale === 'ar' ? 'سنة الموديل في الكتالوج: ' : 'Model year stated in the brochure: ') + brochure.document_year + '. ' : ''}{locale === 'ar' ? 'تاريخ سريان الكتالوج غير مذكور. التجهيزات تختلف حسب الفئة؛ راجع جدول الفئات في الكتالوج.' : 'The brochure does not state an effective date. Equipment varies by grade; refer to its grade table.'}</p>
        </section>
      ) : null}

      <section className="cd-section" aria-labelledby="mkt-h">
        <h2 id="mkt-h" className="h-section">{c.marketH}</h2>
        {r && r.inWindow != null ? (
          <div className="grid grid-2">
            <div className="card">
              <div className="small">{r.window ? v2.regsWindow(monthLabel(r.window[0], locale), monthLabel(r.window[1], locale)) : c.regLast12}</div>
              <div className="cd-price tnum">{num(r.inWindow)}</div>
              {r.rank && r.ranked ? <div className="small tnum">{v2.rankSlice(r.rank, r.ranked)}</div> : null}
              {r.share != null ? <div className="small tnum">{v2.share}: {(r.share * 100).toFixed(1)}%</div> : null}
              {r.yoy != null ? <div className="small tnum">{r.yoy > 0 ? '+' : ''}{(r.yoy * 100).toFixed(1)}% {v2.yoy}</div> : null}
              {r.firstSeen ? <div className="small">{v2.firstSeen}: {monthLabel(r.firstSeen, locale)}</div> : null}
              <p className="small" style={{ marginBlockEnd: 0 }}>{v2.regsNote}{r.monthsMissing.length ? ` ${v2.monthsMissing(r.monthsMissing.map(m => monthLabel(m, locale)).join(', '))}` : ''}</p>
            </div>
            <div className="card" role="group" aria-label={locale === 'ar' ? 'التسجيلات الشهرية' : 'Monthly registrations'}>
              <div className="bars">{monthly.map(m => (
                <div className="b" key={m.month}><i style={{ height: `${Math.max(3, (m.count / maxM) * 80)}px` }} title={`${m.month}: ${m.count}`} /><span className="tnum" style={{ fontSize: 10 }}>{m.month.slice(5)}</span></div>
              ))}</div>
            </div>
          </div>
        ) : <div className="slot-empty">{v2.gaps.REGISTRATION_UNLINKED}</div>}
      </section>

      {alts.length ? (
        <section className="cd-section" aria-labelledby="alt-h">
          <h2 id="alt-h" className="h-section">{c.altH}</h2>
          <div className="grid grid-3">{alts.map(a => <CarCard key={a.id} car={a} locale={locale} />)}</div>
          <p style={{ marginBlockStart: 16 }}><Link prefetch={false} className="btn btn-ghost" href={L(`/compare?ids=${[car.id, ...alts.slice(0, 2).map(a => a.id)].join(',')}`)}>{c.compare}</Link></p>
        </section>
      ) : null}

      <section className="cd-section card" style={{ background: 'var(--ci-color-fog)' }} aria-labelledby="fmc-h">
        <h2 id="fmc-h" className="h-section">{c.fmcH}</h2>
        <p className="sub">{c.fmcBody}</p>
        <Link prefetch={false} className="btn btn-primary" href={L(`/find-my-car?model=${encodeURIComponent(car.p1Id ?? car.id)}`)}>{t.nav.fmc}</Link>
      </section>

      <section className="cd-section">
        <details className="evidence">
          <summary>{c.evidenceH}</summary>
          <p className="small">{locale === 'ar' ? 'نسخة البيانات' : 'Data version'}: <bdi>{meta.registry_version}</bdi> · <bdi>{meta.snapshot_id}</bdi></p>
          <p className="small">{v2.marketNote} {v2.regsNote}</p>
          <p className="small"><Link prefetch={false} className="link" href={L('/methodology')}>{t.footer.methodology}</Link></p>
        </details>
      </section>

      {related.length ? (
        <section className="cd-section" aria-labelledby="rel-h">
          <h2 id="rel-h" className="h-section">{c.relatedH}</h2>
          <div className="grid grid-3">{related.map(x => (
            <Link prefetch={false} key={x.slug} className="news-card" href={L(`/news/${x.slug}`)}><span className="tag">{t.news.types[x.type]}</span><h3>{x.title[locale]}</h3><p>{x.summary[locale]}</p></Link>
          ))}</div>
        </section>
      ) : null}
    </div>
  );
}
