import type { Locale } from '@/lib/i18n/config';
import type { PublicImage, ResultPhoto } from '@/lib/vehicles/types';

type CreditImage = Pick<PublicImage, 'scope' | 'attribution'> & Partial<Pick<PublicImage, 'credit' | 'sourcePage' | 'variantNote'>>;
const copy = {
  en: { illustrative: 'Illustrative model photo — trim and market may differ', local: 'Official model photo — trim and model year may differ', source: 'Photo source', license: 'License', changes: 'Image changes' },
  ar: { illustrative: 'صورة توضيحية للموديل — الفئة والسوق ممكن يختلفوا', local: 'صورة رسمية للموديل — الفئة وسنة الموديل ممكن يختلفوا', source: 'مصدر الصورة', license: 'الترخيص', changes: 'تعديلات الصورة' },
};
export function imageAlt(image: PublicImage, locale: Locale, fallback: string) {
  return image.alt?.[locale] || fallback;
}
/* Cards are links to the detail page, hence no nested anchors. Full linked rights are on that page. */
export function ImageSummary({ image, locale }: { image: CreditImage; locale: Locale }) {
  if (image.scope === 'model_local' && image.credit) return <span className="ci-photo-summary" data-photo-scope="model_local">
    {copy[locale].local} · <bdi>{image.credit}</bdi>{image.variantNote ? <> · {image.variantNote[locale]}</> : null}</span>;
  if (image.scope !== 'global_illustrative' || !image.attribution) return null;
  const a = image.attribution;
  return <span className="ci-photo-summary" data-photo-scope="global_illustrative">
    {copy[locale].illustrative} · <bdi>{a.author} ({a.license})</bdi></span>;
}
export function ImageCredit({ image, locale, legacyLabel }: { image: CreditImage | ResultPhoto; locale: Locale; legacyLabel?: string }) {
  const t = copy[locale], a = image.attribution;
  if (image.scope === 'global_illustrative' && a) return <p className="ci-photo-credit" data-photo-scope="global_illustrative">
    <strong>{t.illustrative}</strong>{image.variantNote ? <><br />{image.variantNote[locale]}</> : null}<br />
    {t.source}: <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer"><bdi>{a.authorUrl ? a.title : a.title + ' — ' + a.author}</bdi></a>
    {a.authorUrl ? <> · <a href={a.authorUrl} target="_blank" rel="noopener noreferrer"><bdi>{a.author}</bdi></a></> : null}
    {' · '}{t.license}: <a href={a.licenseUrl} target="_blank" rel="noopener noreferrer"><bdi>{a.license}</bdi></a>
    {' · '}{t.changes}: {a.changes[locale]}
  </p>;
  if (image.scope === 'model_local' && 'credit' in image && image.credit) return <p className="ci-photo-credit" data-photo-scope="model_local">
    <strong>{t.local}</strong>{image.variantNote ? <><br />{image.variantNote[locale]}</> : null}<br />{t.source}: {image.sourcePage ? <a href={image.sourcePage} target="_blank" rel="noopener noreferrer"><bdi>{image.credit}</bdi></a> : <bdi>{image.credit}</bdi>}
  </p>;
  if (!('credit' in image) || !image.credit) return null;
  return <p className="ci-photo-credit">{legacyLabel ?? t.source}{' '}
    {image.sourcePage ? <a href={image.sourcePage} target="_blank" rel="noopener noreferrer"><bdi>{image.credit}</bdi></a> : <bdi>{image.credit}</bdi>}</p>;
}
