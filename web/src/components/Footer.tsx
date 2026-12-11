import Link from 'next/link';
import ConsentSettings from '@/components/ConsentSettings';
import type { Locale } from '@/lib/i18n/config';
import { SOCIAL_LINKS } from '@/lib/social';
import { dict } from '@/lib/i18n/dictionaries';
import { growth } from '@/lib/i18n/growth';
import { vehicles } from '@/server/vehicles/read-model';
import { brandName, sortBrands } from '@/components/brand';

/* Fat footer (Brand V2.1): logo on ink uses the white-with-yellow-brackets variant (rule F1). The data version stays
   machine-readable on the element for QA; it is not shown to customers. */
export default function Footer({ locale, dataVersion }: { locale: Locale; dataVersion: string }) {
  const t = dict(locale), f = t.footer, L = (p: string) => `/${locale}${p}`;
  const top = [...vehicles().brands()].sort((a, b) => b.registrations - a.registrations).slice(0, 8);
  return (
    <footer className="gf inverse" data-version={dataVersion}>
      <div className="wrap">
        <div className="gf-cols">
          <div className="gf-brand">
            <img src="/brand/carindexed-logo-white-yellow.svg" alt="CarIndexed" width={114} height={24} />
            <p>{f.about}</p>
            <p className="gf-tag">{t.tagline}</p>
          </div>
          <div><h2>{f.cols.cars}</h2><ul>
            <li><Link prefetch={false} href={L('/find-my-car')}>{t.nav.fmc}</Link></li>
            <li><Link prefetch={false} href={L('/cars')}>{f.browseAll}</Link></li>
            <li><Link prefetch={false} href={L('/market')}>{t.nav.market}</Link></li>
            <li><Link prefetch={false} href={L('/compare')}>{t.nav.compare}</Link></li>
            <li><Link prefetch={false} href={L('/search')}>{t.nav.search}</Link></li>
          </ul></div>
          <div><h2>{f.cols.brands}</h2><ul>
            {sortBrands(top, locale).map(b => (
              <li key={b.id}><Link prefetch={false} href={L(`/market/catalog?brand=${b.id}`)}>{locale === 'ar' && !b.ar ? <bdi>{brandName(b, locale)}</bdi> : brandName(b, locale)}</Link></li>
            ))}
            <li><Link prefetch={false} href={L('/market/catalog')}>{f.allBrands}</Link></li>
          </ul></div>
          <div><h2>{f.cols.content}</h2><ul>
            <li><Link prefetch={false} href={L('/news?type=news')}>{f.newsL}</Link></li>
            <li><Link prefetch={false} href={L('/news?type=guide')}>{f.guidesL}</Link></li>
            <li><Link prefetch={false} href={L('/news?type=insight')}>{f.insightsL}</Link></li>
            <li><Link prefetch={false} href={L('/methodology')}>{f.methodology}</Link></li>
          </ul></div>
          <div><h2>{f.cols.company}</h2><ul>
            <li><Link prefetch={false} href={L('/independence')}>{f.independence}</Link></li>
            <li><Link prefetch={false} href={L('/about')}>{f.about2}</Link></li>
            <li><Link prefetch={false} href={L('/about#business')}>{growth(locale).footer.business}</Link></li>
            <li><Link prefetch={false} href={L('/contact')}>{f.contact}</Link></li>
            <li><Link prefetch={false} href={L('/privacy')}>{f.privacy}</Link></li>
            <li><Link prefetch={false} href={L('/terms')}>{f.terms}</Link></li>
            <li><ConsentSettings label={dict(locale).consent.panelTitle} /></li>
          </ul></div>
        </div>
        <nav className="gf-social" aria-label={f.follow}>
          <span>{f.follow}</span>
          <ul>
            {SOCIAL_LINKS.map(s => <li key={s.name}><a href={s.href} target="_blank" rel="noopener noreferrer"><bdi>{s.name}</bdi></a></li>)}
          </ul>
        </nav>
        <div className="gf-bottom">
          <span>{f.rights}</span>
          <span>{t.taglineShort}</span>
        </div>
      </div>
    </footer>
  );
}
