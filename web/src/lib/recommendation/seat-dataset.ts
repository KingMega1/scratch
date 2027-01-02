/* Hard seven-seat input projection over immutable P1/P2. Never inherit a model-wide seat range
   onto a price grade. Exact accepted current price label is positive evidence only when it explicitly
   names the seat count, or an accepted specification explicitly binds the same year and full grade. */
/* eslint-disable @typescript-eslint/no-explicit-any */
export const STRICT_SEAT_POLICY = 'P5-CURRENT-GRADE-SEATS-2027-01-02-v2-W3';
export function explicitSeats(label:unknown):number|null {
  if(typeof label!=='string')return null; const m=label.match(/(?:^|[^0-9])([56789])\s*[- ]?\s*(?:seats?|seaters?|مقاعد|ركاب)(?=$|[^a-z0-9])/i);return m?Number(m[1]):null;
}
export function strictSevenDataset<D extends {U:{models:any[];[k:string]:any};[k:string]:any}>(ds:D,serving:any,currentTrims:(m:any)=>any[],sidecar?:any,boundP2Sha?:string):D {
  // Scope sidecar is usable only on its exact accepted immutable W10 P1/P2 binding.
  const rows=sidecar?.schema==='carindexed.p5.verified-grade-seat-scope.v1'&&sidecar.p1_dataset_sha256===ds.sha256&&sidecar.p2_serving_sha256===boundP2Sha&&sidecar.p2_release_id===serving.release_id&&sidecar.p2_revision===serving.revision&&Array.isArray(sidecar.rows)?sidecar.rows:[];
  const by=new Map<string,any>([...(serving.entries??[]),...(serving.market_additions??[])].map((m:any)=>[m.p1_id??m.identity,m]));
  return {...ds,U:{...ds.U,models:ds.U.models.map(m=>{
    const entry=by.get(m.id), accepted=entry?.accepted, prices=accepted?.price?.trims??[], specs=accepted?.specs?.seats??[];
    const current=currentTrims(m); const known=current.map(t=>{
      const price=prices.find((p:any)=>p.label===t.label&&p.price_egp===t.min&&(p.model_year??null)===(t.year??null));
      if(!price)return {t,n:null};
      const label=explicitSeats(price.label);
      // Only structured explicit same MY AND exact full source-grade identity can augment an accepted price label. No free-text guess/partial alias.
      const exact=specs.filter((s:any)=>s.model_year!=null&&s.model_year===t.year&&(s.trim===t.label||s.grade===t.label)&&/^\d+$/.test(String(s.value)));
      // Seat evidence for a null-year grade is valid only if independent P2 explicitly bound the exact existing price ID.
      const scoped=rows.filter((r:any)=>r.p1_id===m.id&&r.p2_model_id===entry.p2_model_id&&r.grade===t.label&&r.model_year===(t.year??null)&&r.bound_price_egp===t.min&&r.seats===7&&typeof r.evidence_ref==='string'&&r.evidence_ref.startsWith('urn:carindexed:evidence:')&&prices.some((p:any)=>p.label===t.label&&p.price_egp===t.min&&(p.model_year??null)===(t.year??null)&&(p.price_id??null)===r.grade_id)&&(r.model_year!==null||typeof r.grade_id==='string'));
      const nums=[...new Set([...(label!=null?[label]:[]),...exact.map((s:any)=>Number(s.value)),...scoped.map((r:any)=>r.seats)])];
      return {t,n:nums.length===1?nums[0]:null};
    });
    const yes=known.filter(x=>x.n!=null&&x.n>=7);
    if(yes.length)return {...m,trims:yes.map(x=>x.t),seats:[...new Set(yes.map(x=>x.n))]};
    // Retain original current prices and identity for explainable shortlist/unknown, never show as confirmed eligible.
    return {...m,seats:known.length&&known.every(x=>x.n!=null&&x.n<7)?[...new Set(known.map(x=>x.n))]:[]};
  })}};
}
