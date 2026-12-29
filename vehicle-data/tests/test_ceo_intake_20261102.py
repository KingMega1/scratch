import csv,hashlib,json,pathlib,subprocess,sys,unittest
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests'))
BASE='01f976ed5eadd6a8fdc9a649c8adc8f0145fc01b'
def rows(p):return list(csv.DictReader((ROOT/p).open()))
def obj(p):return json.loads((ROOT/p).read_text())
class ConfirmedIntake(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.c=obj('views/canonical_u11.json');cls.by={m['p1_id']:m for m in cls.c['models']}
  cls.old=json.loads(subprocess.check_output(['git','show',BASE+':vehicle-data/views/canonical_u11.json'],cwd=ROOT))
  cls.ledger=rows('review/ceo_confirmed_prices_20261102.csv');cls.p=[r for r in rows('registry/u11_prices.csv') if r.get('ledger_row_id','').startswith('CEO1102-')]
 def test_all_rows_accounted(self):
  options=rows('registry/price_options_20261102.csv')
  self.assertEqual(len(self.p),89);self.assertEqual(len(options),7)
  self.assertEqual({r['ledger_row_id'] for r in self.p+options},{r['row_id'] for r in self.ledger})
 def test_confirmed_values_unchanged(self):
  ledger={r['row_id']:r for r in self.ledger}
  for r in self.p+rows('registry/price_options_20261102.csv'):
   self.assertEqual(r['price_egp'],ledger[r['ledger_row_id']]['price_egp'])
   self.assertEqual(r['source_sha256'],ledger[r['ledger_row_id']]['source_sha256'])
 def test_no_accepted_evidence_lost(self):
  # every accepted value at the pre-intake base is still present (prices may only be superseded by confirmed intake rows)
  affected={r['p1_id'] for r in self.ledger}|{r['p1_id'] for f in ROOT.glob('registry/ceo_confirmed_accepted_*.csv') for r in csv.DictReader(f.open())}  # later CEO intakes supersede by design
  def kept(o,n):
   if o in (None,[],{},'',False):return True
   if isinstance(o,dict):return isinstance(n,dict) and all(kept(v,n.get(k)) for k,v in o.items())
   if isinstance(o,list):return isinstance(n,list) and all(any(kept(x,y) for y in n) for x in o)
   return o==n
  # owner corrections (PR #11): registry/price_holds.csv rows and PY-1 rows whose old model_year was a model name (e.g. 2008)
  held={r['p1_id'] for r in rows('registry/price_holds.csv')}
  # MG Al Mansour 17.12.2026 (P2-MG-20261229): additive Tier A manual rows change the served price of exactly these six MG models; exact before/after are asserted in tests/test_mg_mansour_20261217.py
  affected=affected|{'mg/4','mg/5','mg/7','mg/hs','mg/zs','mg/rx5'}
  # AT-174 (2026-12-12): reviewer-accepted newer Soueast list (2026-11-18) supersedes the 2026-10-18 rows of the same value (history kept as CORROBORATES_TIER_A_DOC)
  # Exemption is keyed on the EXACT 8 replaced observations (price_id -> (p1_id, year, trim label, price)); every other trim/price of those models is still checked in full.
  at174=obj('review/at174-integration-20261212.json')['change_B'];pr={r['price_id']:r for r in rows('registry/u11_prices.csv')}
  # 2026-12-28: the replaced-observation check compares EVERY non-provenance field of the old served trim (tests/at174_guard.py, explicit named overrides).
  from at174_guard import eight_row_violations,PROVENANCE_FIELDS as PROV
  self.assertEqual(eight_row_violations({m['p1_id']:m for m in self.old['models']},self.by,list(pr.values()),at174['refreshes']),[])
  repl=set()
  for x in at174['refreshes']:
   r=pr[x['price_id']];repl.add((r['p1_id'],int(r['model_year']),r['trim_label'],int(r['price_egp'])))
  self.assertEqual(len(repl),8);self.assertEqual(len(at174['refreshes']),8)
  at_models={t[0] for t in repl}
  def bad_year(p):return any(t.get('model_year') and not 2015<=t['model_year']<=2035 for t in (p or {}).get('trims',[]))
  vp={x['p1_id']:{(str(r['model_year']),r['trim_label']) for r in rows('registry/version_powertrains_20261108.csv') if r['status']=='ACCEPT' and r['p1_id']==x['p1_id']} for x in rows('registry/version_powertrains_20261108.csv')}
  corr=rows('registry/spec_fact_corrections.csv')  # SC-1 (AT-174): owner-accepted removal of a mis-attributed fact; original row kept in the corrections file
  for old in self.old['models']:
   now=self.by[old['p1_id']]
   for c in [c for c in corr if c['p1_id']==old['p1_id']]:
    sp={f:[x for x in l if not(f==c['field'] and x['value']==c['value'] and x['applicability']==c['applicability'] and x['issuer']==c['issuer'])] for f,l in old['specs'].items()}
    old=dict(old,specs={f:l for f,l in sp.items() if l})
   if old['p1_id'] in vp and old.get('price'):  # VP-1 (AT-39): powertrain of listed versions corrected from the price list's own wording
    old=dict(old,price=dict(old['price'],trims=[{x:y for x,y in t.items() if not(x=='powertrain' and (str(t.get('model_year') or ''),t['label']) in vp[old['p1_id']])} for t in old['price']['trims']]))
   if old['p1_id']=='rox/01' and old.get('price'):  # ROX01-POWERTRAIN-CLASS-ELECTRIC-REMOVED (SC-1, 2026-12-29): trim powertrain label Electric -> Hybrid; nothing else may change
    old=dict(old,price=dict(old['price'],trims=[{x:y for x,y in t.items() if x!='powertrain'} for t in old['price']['trims']]))
   if old['p1_id'] in held or bad_year(old.get('price')):affected=affected|{old['p1_id']}
   if old['p1_id'] in at_models:
    self.assertNotIn(old['p1_id'],affected)  # the AT-174 models get no blanket price exemption from any other path
    po,pn=old['price'],now.get('price');self.assertTrue(po and pn,old['p1_id'])
    self.assertTrue(kept({x:y for x,y in po.items() if x not in PROV+('trims',)},{x:y for x,y in pn.items() if x not in PROV+('trims',)}),(old['p1_id'],'price'))
    served={(old['p1_id'],t.get('model_year'),t['label'],t['price_egp']) for t in pn['trims']}
    for t in po['trims']:
     key=(old['p1_id'],t.get('model_year'),t['label'],t['price_egp'])
     if key in repl:  # replaced observation: every non-provenance field already compared by eight_row_violations
      self.assertIn(key,served,key)
     else:  # any other old trim/price must be served exactly as before
      self.assertTrue(any(kept(t,y) for y in pn['trims']),('AT-174 non-replaced trim lost or changed',key))
   for k,v in old.items():
    if k in ('gaps','rework_price_rows') or (k=='price' and (old['p1_id'] in affected or old['p1_id'] in at_models)):continue  # counters are not evidence
    if k=='hero_image_limited' and v and now.get('hero_image') and (now['hero_image'] or {}).get('src')==v.get('src'):
     # IM-2: the shared file holds the accepted official hero; the archive record keeps its provenance but is no longer served as that file
     self.assertIsNone(now[k]['src']);self.assertEqual({x:y for x,y in now[k].items() if x not in('src','meta')},{x:y for x,y in v.items() if x!='src'});continue
    self.assertTrue(kept(v,now.get(k)),(old['p1_id'],k))
 def test_u11_not_expanded(self):
  self.assertEqual({m['p1_id'] for m in self.c['models'] if m['universe']=='U11_283'},{m['p1_id'] for m in self.old['models'] if m['universe']=='U11_283'})
  self.assertEqual(self.c['counts']['models'],283)
 def test_identities_unique(self):
  rr=rows('registry/u11_models.csv')
  for k in ['model_id','p1_id','site_slug']:self.assertEqual(len({r[k] for r in rr}),len(rr))
  for k in ['jaecoo/j5','jaecoo/j7','jaecoo/j7-phev','jaecoo/j8-phev','jac/rf8-phev']:self.assertIn(k,self.by)
 def test_no_options_as_retail(self):
  ids={r['option_id'] for r in rows('registry/price_options_20261102.csv')}
  for m in self.c['models']:
   for t in (m['price'] or {}).get('trims',[]):self.assertNotIn(t.get('price_id'),ids)
 def test_kia_baselines(self):
  rr=[r for r in self.p if r['p1_id'].startswith('kia/')];self.assertEqual(len(rr),21)
  for r in rr:self.assertEqual(int(r['baseline_egp'])+int(r['confirmed_delta_egp']),int(r['price_egp']))
 def test_null_year_and_dates(self):
  ledger={r['row_id']:r for r in self.ledger}
  for r in self.p:
   self.assertEqual(r['model_year'],ledger[r['ledger_row_id']]['model_year'])
   if not ledger[r['ledger_row_id']]['effective_date']:self.assertFalse(r['effective_date'])
   if r['date_basis']=='SOURCE_PRINTED_DATE':self.assertFalse(r['effective_date']);self.assertTrue(r['printed_date'])
 def test_media_provenance_not_relabelled(self):
  for r in self.p:
   if r['p1_id'].startswith(('jaecoo/','jac/','bmw/','deepal/','kia/')):self.assertEqual(r['tier'],'C');self.assertTrue(r['confirmation_authority'])
   else:self.assertEqual(r['source_type'],'Official Pricelist')
 def test_bmw_no_invented_trim(self):
  r=next(r for r in self.p if r['p1_id']=='bmw/7-series');self.assertEqual(r['kind'],'from');self.assertNotIn('740i',r['trim_label'])
  self.assertEqual(self.by['bmw/7-series']['price']['trims'],[])
 def test_brochures_and_cycles(self):
  rr=obj('review/brochure_acceptance_20261102.json');self.assertEqual(sum(r['spec_fact_count'] for r in rr),73)
  for r in rr:self.assertEqual(r['warranty'],'NOT_STATED');self.assertIsNone(r['model_year'])
  for key in ['jaecoo/j7-phev','jaecoo/j8-phev']:self.assertEqual(self.by[key]['specs']['range_cycle'][0]['value'],'UNSTATED')
 def test_serving_matches_canonical(self):
  rel=obj('views/catalogue-serving.release.json')
  for e in rel['entries']+rel['market_additions']:
   key=e.get('p1_id') or e['identity'];self.assertEqual(e['accepted']['price'],self.by[key]['price'])
 def test_rebuild_reproduces_intake(self):
  r=subprocess.run([sys.executable,str(ROOT/'scripts/canonical.py')],capture_output=True)
  self.assertEqual(r.returncode,0,r.stderr)
  acc={x['ledger_row_id'] for x in rows('registry/u11_prices.csv') if x.get('ledger_row_id','').startswith('CEO1102-') and x['status']=='ACCEPT'}
  later={x['ledger_row_id'] for x in rows('registry/u11_prices.csv') if x.get('ledger_row_id','').startswith('CEO1102-') and x['status']=='SUPERSEDED_BY_LATER_INTAKE'}
  self.assertEqual(later,{'CEO1102-060'})  # PI-2: Jetour T2 Matte replaced by the Kasrawy-branded original (ceo1104-016)
  self.assertEqual(acc|later,{x['ledger_row_id'] for x in rows('registry/ceo_confirmed_accepted_20261102.csv')})
  self.assertEqual(len(acc|later),89)
 def test_altered_intake_refused_before_writes(self):
  import shutil,tempfile
  sys.path.insert(0,str(ROOT/'scripts'));import canonical as c
  tmp=pathlib.Path(tempfile.mkdtemp())
  for d in ('registry','review'):(tmp/d).mkdir()
  for f in ('review/ceo_acceptance_20261102.json','review/ceo_confirmed_prices_20261102.csv'):shutil.copy(ROOT/f,tmp/f)
  src=(ROOT/'registry/ceo_confirmed_accepted_20261102.csv').read_text().splitlines(True)
  old=c.ROOT
  try:
   c.ROOT=str(tmp)
   for bad in (src[:-1], src[:1]+[src[1].replace(',ACCEPT,',',REWORK,',1)]+src[2:]):
    (tmp/'registry/ceo_confirmed_accepted_20261102.csv').write_text(''.join(bad))
    with self.assertRaises(SystemExit):c.protected_intake()
  finally:c.ROOT=old;shutil.rmtree(tmp)
 def test_release_hashes(self):
  # the manifest records the files produced by the intake commit itself; later releases supersede them
  m=obj('review/ceo_acceptance_20261102.json')
  for key,path in [('canonical_sha256','views/canonical_u11.json'),('release_sha256','views/catalogue-serving.release.json')]:
   blob=subprocess.check_output(['git','show','5a373d7:vehicle-data/'+path],cwd=ROOT)
   self.assertEqual(m[key],hashlib.sha256(blob).hexdigest())
if __name__=='__main__':unittest.main()
