/* The tests that load server modules through ts.transpileModule + a hand-written require map (catalogue-coverage, at51-runtime-links,
   recommendation-regression) need the Fully electric (EV) modules too. This transpiles the REAL lib files (no stubs) for them. */
import fs from 'node:fs';
import ts from 'typescript';

const root = new URL('../../../', import.meta.url);
const load = (rel, deps = {}) => {
  const code = ts.transpileModule(fs.readFileSync(new URL(rel, root), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(id => { if (id in deps) return deps[id]; throw new Error('ev-modules: unexpected import ' + id); }, module, module.exports);
  return module.exports;
};
const vp = load('src/lib/vehicles/verified-powertrain.ts');
const ds = load('src/lib/recommendation/bev-dataset.ts', { '../vehicles/verified-powertrain.ts': vp });
const presence = load('src/lib/vehicles/egypt-presence.ts');
const copy = load('src/lib/recommendation/bev-copy.ts');
export const evMocks = () => ({
  '@data/registry/verified-powertrains.json': JSON.parse(fs.readFileSync(new URL('data/registry/verified-powertrains.json', root), 'utf8')),
  '@/lib/vehicles/verified-powertrain': vp,
  '@/lib/recommendation/bev-dataset': ds,
  '@/lib/recommendation/bev-copy': copy,
  '@/lib/vehicles/egypt-presence': presence,
});

// Legacy VM harnesses load the actual FMC service; resolve its additional pure modules and pinned data.
// Keep this separate from evMocks so unrelated catalogue tests retain their existing mock graph.
export const recommendationMocks = () => ({
  ...evMocks(),
  '@/lib/recommendation/intent-boundary': load('src/lib/recommendation/intent-boundary.ts'),
  '@/lib/recommendation/seat-dataset': load('src/lib/recommendation/seat-dataset.ts'),
  '@data/registry/catalogue-serving.release.json': JSON.parse(fs.readFileSync(new URL('data/registry/catalogue-serving.release.json', root), 'utf8')),
  '@data/registry/verified-grade-seats.scope.json': JSON.parse(fs.readFileSync(new URL('data/registry/verified-grade-seats.scope.json', root), 'utf8')),
});
