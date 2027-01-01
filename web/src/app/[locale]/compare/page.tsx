import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dict } from '@/lib/i18n/dictionaries';
import { num } from '@/lib/format';
import { pageMeta } from '@/lib/seo';
import { vehicles } from '@/server/vehicles/read-model';
import { CarMedia, CarName, OfficialFigure, PriceFrom, PriceState, GaPowertrainUnknown, carNameText } from '@/components/car';
import { ImageCredit } from '@/components/ImageCredit';
import { p2SpecLabel, ScopedSpecFacts } from '@/components/p2content';
import TrackOnMount from '@/components/TrackOnMount';
import type { PublicCar } from '@/lib/vehicles/types';

type P = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return pageMeta(locale, '/compare', dict(locale).compare.h1, dict(locale).compare.lede);
}

/* Compare shell: facts side by side, gaps shown as gaps. No winner marks: there is no buyer brief on this page. */
export default async function Compare({ params, searchParams }: P) {
  const { locale: l } = await params;
  if (!isLocale(l)) notFound();
  const locale = l as Locale;
  const t = dict(locale), c = t.compare;
  const sp = await searchParams;
  const raw = [typeof sp.ids === 'string' ? sp.ids : '', ...(['a', 'b', 'c'] as const).map(k => (typeof sp[k] === 'string' ? sp[k] : ''))].join(',');
  const V = vehicles();
  const ids = [...new Set(raw.split(',').map(s => s.trim()).filter(s => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)))].filter(id => V.get(id)).slice(0, 3);
  const cars = ids.map(id => V.get(id)!) as PublicCar[];
  const options = [...V.all()].sort((a, b) => carNameText(a, locale).localeCompare(carNameText(b, locale)));
  // Unknown values: the price wording only where the missing value is a price; elsewhere the neutral catalogue wording.
  const dash = <span className="state state-unknown">{t.catalog.na}</span>;
  const noPrice = <span className="state state-unknown">{t.state.unknown}</span>;
  const top = (x: PublicCar) => x.trims.at(-1);
  // W9 brochure observations are separate source-grade facts; never flatten them into generic model/grade values.
  const allFacts = (x: PublicCar, key: string) => x.p2?.specs.find(s => s.key === key)?.facts ?? [];
  const warrantyFacts = (x: PublicCar) => x.p2?.warranty.map(w => w.fact) ?? [];
  const nativeKeys: Record<string, string> = { transmission:'transmission', drive_type:'drive', seats:'seats', engine_capacity:'engine_cc', horsepower:'power_hp' };
  const spec = (x: PublicCar, k: string) => {
    const key = nativeKeys[k];
    const facts = k === 'warranty' ? warrantyFacts(x) : key ? allFacts(x, key) : [];
    if (facts.some(f => f.sourceGradeScope)) return <ScopedSpecFacts specKey={key ?? 'warranty'} facts={facts} locale={locale} />;
    return x.specs[k] ? <>{x.specs[k].values.map((v, i) => <div key={i}><bdi>{v.value}</bdi></div>)}
      {x.priceFrom.gaScope ? <span className="small">{locale === 'ar' ? 'بيانات الموديل؛ مش تأكيد لفئة GA المسعّرة' : 'Model information; not confirmed for the priced GA grade'}</span> : null}</> : dash;
  };
  const rows: [string, (car: PublicCar) => React.ReactNode][] = [
    [c.rows.from, x => <PriceFrom car={x} locale={locale} />],
    [c.rows.to, x => top(x) ? <OfficialFigure o={top(x)!.official} locale={locale} /> : noPrice],
    [c.rows.state, x => <PriceState state={x.priceFrom.state} official={x.priceFrom.isOfficial !== false} publishedReference={x.priceFrom.publishedReference} gaScope={x.priceFrom.gaScope} locale={locale} />],
    [c.rows.versions, x => x.trims.length ? <span className="tnum">{x.trims.length}</span> : dash],
    [c.rows.pt, x => x.priceFrom.gaScope ? <GaPowertrainUnknown locale={locale} /> : x.powertrains.length ? x.powertrains.map(p => t.pt[p]).join(' / ') : dash],
    [c.rows.hp, x => spec(x, 'horsepower')],
    [t.car.spec.engine_capacity, x => spec(x, 'engine_capacity')],
    [t.car.spec.transmission, x => spec(x, 'transmission')],
    [c.rows.drive, x => spec(x, 'drive_type')],
    [c.rows.seats, x => spec(x, 'seats')],
    [c.rows.warranty, x => spec(x, 'warranty')],
    [c.rows.regs, x => x.registrations?.inWindow != null ? <span className="tnum">{num(x.registrations.inWindow)}</span> : dash],
  ];
  // Only add existing P5-whitelisted W9 keys that are not already rendered by a Compare row.
  // Do not expose the 64 native-only facts or duplicate a generic row.
  const alreadyMapped = new Set(Object.values(nativeKeys));
  const extraScopedKeys = [...new Set(cars.flatMap(x => x.p2?.specs.filter(s => s.facts.some(f => f.sourceGradeScope)).map(s => s.key) ?? []))]
    .filter(k => !alreadyMapped.has(k));
  for (const key of extraScopedKeys) rows.push([p2SpecLabel(key, locale), x => {
    const facts = allFacts(x, key); return facts.length ? <ScopedSpecFacts specKey={key} facts={facts} locale={locale} /> : dash;
  }]);
  // P3 AT-42 item 6(a): a row unknown for every selected car is listed once in a disclosure, not repeated per car.
  const unknownForAll = (f: (car: PublicCar) => React.ReactNode) => cars.length > 0 && cars.every(x => { const v = f(x); return v === dash || v === noPrice; });
  const shown = rows.filter(([, f]) => !unknownForAll(f));
  const missing = rows.filter(([, f]) => unknownForAll(f)).map(([label]) => label);
  const slot = (i: number) => (
    <div className="field" key={i}>
      <label htmlFor={`cmp-${i}`}>{c.pick} {i + 1}</label>
      <select id={`cmp-${i}`} name={['a', 'b', 'c'][i]} defaultValue={ids[i] ?? ''}>
        <option value="">{c.choose}</option>
        {options.map(o => <option key={o.id} value={o.id}>{carNameText(o, locale)}</option>)}
      </select>
    </div>
  );

  return (
    <div className="wrap section" style={{ paddingBlockStart: 32 }}>
      {cars.length ? <TrackOnMount event="compare_view" props={{ model_ids: ids }} /> : null}
      <h1 className="h-page">{c.h1}</h1>
      <p className="lede">{c.lede}</p>
      <form className="cmp-picker" action={`/${locale}/compare`} method="get" style={{ alignItems: 'end' }}>
        {[0, 1, 2].map(slot)}
        <button className="btn btn-primary" type="submit">{c.add}</button>
      </form>
      {cars.length < 2 ? <div className="notice" style={{ marginBlockEnd: 20 }}>{c.empty}</div> : null}
      {cars.length ? (
        <div className="cmp-wrap">
          <table className="cmp" style={{ minWidth: 160 + cars.length * 200 }}>
            <thead><tr><td />{cars.map(x => (
              <th key={x.id} scope="col" className="cmp-car">
                <CarMedia car={x} locale={locale} />
                {x.image?.scope ? <ImageCredit image={x.image} locale={locale} /> : null}
                <Link prefetch={false} href={`/${locale}/cars/${x.id}`}><CarName car={x} locale={locale} /></Link>
                <div><Link prefetch={false} className="small" href={`/${locale}/compare?ids=${ids.filter(i => i !== x.id).join(',')}`}>{c.remove}</Link></div>
              </th>))}</tr></thead>
            <tbody>{shown.map(([label, f]) => (
              <tr key={label}><th scope="row">{label}</th>{cars.map(x => <td key={x.id}>{f(x)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}
      {cars.length && missing.length ? (
        <details className="cmp-missing" data-cmp-missing={missing.length}>
          <summary>{t.catalog.na} ({num(missing.length)})</summary>
          <ul>{missing.map(m => <li key={m}>{m}</li>)}</ul>
        </details>
      ) : null}
      {cars.length >= 2 ? (
        <div className="notice" style={{ marginBlockStart: 20 }}>{c.noWinner} <Link prefetch={false} className="link" href={`/${locale}/find-my-car`}>{t.nav.fmc}</Link></div>
      ) : null}
    </div>
  );
}
