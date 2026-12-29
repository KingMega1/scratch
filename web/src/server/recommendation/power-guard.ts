/* Find My Car: power display guard (P5 layer; the hash-pinned P1 engine/transport is not edited).

   The P1 dataset carries horsepower only at MODEL level (`hp: number[]`, one value per engine variant, no per-version
   figure) and the released presenter prints "up to <max> hp" for the model. When the result shows only some of the
   model's current versions (for example the single petrol Highline Plus of the Soueast S06, whose model-level list
   [156, 197, 355] includes the 355 hp PHEV), that figure is not verified for the displayed version(s).

   Rule: a power figure is shown for a car only when it is verified for the exact displayed version(s):
     A. every current version of the model is displayed (the model-level "up to" is then exact), or
     B. the model has ONE distinct hp value and ONE powertrain, so every version has that figure.
   Otherwise the power line is omitted everywhere it would appear: the specs row, the compare-table cell (a row with no
   verified cell is dropped; a row that was already "—" in every cell is kept as released), reason lines ("Up to N hp ..."), and "more/less power" comparison lines.
   Ranking, prices, versions, copy and result_id are untouched; only the hp claims for unverified cars are removed. */

/* eslint-disable @typescript-eslint/no-explicit-any */
type M = Record<string, any>;

const HP_TEXT = /\bhp\b|حصان/i;
const SPEC_ROW = /<div><dt>(?:Power|القوة)<\/dt><dd>(?:(?!<\/dd>)[\s\S])*<\/dd><\/div>/g;
const HP_LI = /<li\b[^>]*>(?:(?!<\/li>)[\s\S])*?(?:\bhp\b|حصان)(?:(?!<\/li>)[\s\S])*?<\/li>/gi;
const POWER_ROW = /<tr><th scope="row">(?:Power|القوة)<\/th>((?:<td\b[^>]*>(?:(?!<\/td>)[\s\S])*<\/td>)+)<\/tr>/;
const CELL = /<td\b([^>]*)>((?:(?!<\/td>)[\s\S])*)<\/td>/g;

// Same "current versions" notion as the released engine (latest model year, priced, named, de-duplicated).
export function currentTrims(m: M): M[] {
  const trims: M[] = Array.isArray(m?.trims) ? m.trims : [];
  const y = Math.max(0, ...trims.map(t => t.year || 0));
  let tr = trims.filter(t => (t.year || 0) === y && t.min > 0);
  const named = tr.filter(t => !/^(unspecified|n\/a|-)?$/i.test((t.label || '').trim()));
  if (named.length) tr = named;
  const key = (t: M) => `${t.min}|${(t.label || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)}`;
  const seen = new Set<string>();
  return tr.filter(t => (seen.has(key(t)) ? false : (seen.add(key(t)), true)));
}

const vkey = (t: M) => `${t.min}|${String(t.label ?? '').toLowerCase()}`;

/** True when the model-level hp is verified for exactly the displayed versions. `displayed` null/empty = not known. */
export function powerVerified(m: M | undefined, displayed: M[] | null): boolean {
  const hp: number[] = Array.isArray(m?.hp) ? m!.hp.filter((x: unknown) => typeof x === 'number' && x > 0) : [];
  if (!m || !hp.length) return false;
  if (new Set(hp).size === 1 && (m.powertrains ?? []).length <= 1) return true; // B
  if (!displayed?.length) return false;
  const shown = new Set(displayed.map(vkey));
  const all = currentTrims(m);
  return all.length > 0 && all.every(t => shown.has(vkey(t))); // A
}

// hp claims inside an html fragment: the spec row (also embedded in the detail's "Key facts") and any reason / comparison list item
const dropLis = (html: unknown) => (typeof html === 'string' ? html.replace(SPEC_ROW, '').replace(HP_LI, '') : html);
const noHp = (frags: any[] | undefined) => (Array.isArray(frags) ? frags.filter(f => !HP_TEXT.test(String(f?.text ?? ''))) : frags);

function sanitizeCar(c: any, hero: any, ok: (id: string, displayed: any[] | null) => boolean) {
  if (!c) return;
  const own = ok(c.id, c.versions ?? null);
  if (!own) {
    if (c.html) { c.html.specs = dropLis(c.html.specs); c.html.detail = dropLis(c.html.detail); }
    c.why = noHp(c.why); c.trade_offs = noHp(c.trade_offs);
    if (c.card) { c.card.why = noHp(c.card.why); c.card.html = dropLis(c.card.html); }
  }
  // "More/less power: A vs H hp" needs both figures verified
  if (c.card && !(own && hero && ok(hero.id, hero.versions ?? null))) { c.card.vs = noHp(c.card.vs); c.card.html = dropLis(c.card.html); }
}

/** Returns the result with unverified power claims removed. `models` = the dataset's U.models. */
export function guardPower<R extends Record<string, any>>(r: R, models: M[]): R {
  if (!r || typeof r !== 'object') return r;
  const byId = new Map<string, M>(models.map(m => [m.id, m]));
  const ok = (id: string, displayed: any[] | null) => powerVerified(byId.get(id), displayed);
  const out: any = structuredClone(r);
  const cars: any[] = [out.hero, ...(out.alternatives ?? [])].filter(Boolean);
  for (const c of cars) sanitizeCar(c, out.hero, ok);
  if (out.less?.id && !ok(out.less.id, null)) out.less.detail_html = dropLis(out.less.detail_html);
  if (typeof out.compare_html === 'string') {
    out.compare_html = out.compare_html.replace(POWER_ROW, (row: string, cells: string) => {
      // A Power row that was already unknown in every cell (the released engine's own "—" row) carries no hp claim: keep it as released.
      const bodies = [...cells.matchAll(CELL)].map(m => m[2].trim());
      if (bodies.length && bodies.every(b => b === '' || b === '—')) return row;
      let i = 0, any = false;
      const next = cells.replace(CELL, (cell: string, attrs: string, body: string) => {
        const c = cars[i++];
        if (c && ok(c.id, c.versions ?? null)) { if (body.trim() && body.trim() !== '—') any = true; return cell; }
        return `<td${attrs ? ' ' + attrs.trim() : ''}>—</td>`;
      });
      return any ? row.replace(cells, next) : '';
    });
  }
  return out as R;
}
