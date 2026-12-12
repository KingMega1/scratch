'use client';
import { useState } from 'react';
import type { Locale } from '@/lib/i18n/config';
import { growth } from '@/lib/i18n/growth';
import { track } from '@/lib/analytics/client';
import LeadForm from './LeadForm';

/* Car page: request the official price / brochure / test drive for this model. Rendered only when leads are on. */
export default function CarLeadCta({ locale, carId, label, emailOn = false }: { locale: Locale; carId: string; label: string; emailOn?: boolean }) {
  const g = growth(locale).carCta;
  const [open, setOpen] = useState(false);
  return (
    <section className="cd-section note-card car-lead" id="request" aria-labelledby="car-lead-h" data-car-lead={carId}>
      <h2 id="car-lead-h" className="h-section" style={{ marginBlockStart: 0 }}>{g.h}</h2>
      <p className="small">{g.body}</p>
      {open ? <LeadForm locale={locale} source="car_page" cars={[{ id: carId, label }]} emailOn={emailOn} />
        : <div><button className="btn btn-primary" type="button" onClick={() => { setOpen(true); track('cta_click', { cta: 'car_request' }); }}>{g.cta}</button></div>}
    </section>
  );
}
