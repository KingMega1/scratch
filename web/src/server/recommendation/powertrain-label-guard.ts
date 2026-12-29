/* Find My Car: powertrain label guard (P5 display layer; the hash-pinned P1 engine/transport/copy is not edited).

   P1's convention types a REEV version as `plugin` (so the released presenter prints "Plug-in hybrid" / «هايبرد بالشحن»). For a model whose EVERY
   accepted version is verified REEV (P2 version powertrains, VP-1: DFSK E5, DFSK E5 Plus, AVATR 07) that label is wrong: it must read "REEV" in both
   locales and never plug-in / PHEV. Rule: only an exact, whole-cell "Plug-in hybrid" / «هايبرد بالشحن» powertrain value of such a model is replaced
   (spec row, key facts, comparison-table cell of that car's column) and the machine field versions[].powertrain 'plugin' -> 'reev'.
   Mixed or unverified models, other cars' cells, ranking, prices, copy and result_id are untouched. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export const REEV_LABEL = 'REEV';
const PLUG = '(?:Plug-in hybrid|هايبرد بالشحن)';
const DT = '(?:Powertrain|الموتور)';
const SPEC = new RegExp(`(<dt>${DT}</dt><dd>)${PLUG}(</dd>)`, 'g');
const ROW = new RegExp(`<tr><th scope="row">${DT}</th>((?:<td\\b[^>]*>(?:(?!</td>)[\\s\\S])*</td>)+)</tr>`);
const CELL = /<td\b([^>]*)>((?:(?!<\/td>)[\s\S])*)<\/td>/g;

/** Index model with at least one accepted version and every one of them typed reev. */
export function isVerifiedReev(m: { trims?: { pt?: string | null }[] } | undefined): boolean {
  const t = m?.trims ?? [];
  return t.length > 0 && t.every(x => x.pt === 'reev');
}

const fix = (h: unknown) => (typeof h === 'string' ? h.replace(SPEC, `$1${REEV_LABEL}$2`) : h);

export function guardPowertrainLabel<R extends Record<string, any>>(r: R, index: Record<string, any>, p1IdOf: (id: string) => string = x => x): R {
  if (!r || typeof r !== 'object') return r;
  const out: any = structuredClone(r);
  const cars: any[] = [out.hero, ...(out.alternatives ?? [])].filter(Boolean);
  const reev = (c: any) => !!c && isVerifiedReev(index[p1IdOf(c.id)]);
  for (const c of cars) {
    if (!reev(c)) continue;
    if (c.html) { c.html.specs = fix(c.html.specs); c.html.detail = fix(c.html.detail); }
    if (c.card) c.card.html = fix(c.card.html);
    for (const v of c.versions ?? []) if (v?.powertrain === 'plugin') v.powertrain = 'reev';
  }
  if (typeof out.compare_html === 'string') {
    out.compare_html = out.compare_html.replace(ROW, (row: string, cells: string) => {
      let i = 0;
      const next = cells.replace(CELL, (cell: string, attrs: string, body: string) => {
        const c = cars[i++];
        return c && reev(c) && new RegExp(`^${PLUG}$`).test(body.trim()) ? `<td${attrs ? ' ' + attrs.trim() : ''}>${REEV_LABEL}</td>` : cell;
      });
      return row.replace(cells, next);
    });
  }
  return out as R;
}
