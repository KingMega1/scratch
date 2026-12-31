import { json } from '@/server/http/guard';
import { vehicles } from '@/server/vehicles/read-model';
import { recommendationStatus } from '@/server/recommendation/provider';
import { selectedBinding } from '@/server/p1/release';
import { serverEnv, leadsEnabled, leadEmailEnabled } from '@/server/env';
import manifest from '@data/registry/sync-manifest.json';

export const dynamic = 'force-dynamic';

/* Public health/version probe. Versions and integrity only — no secrets, no internal data. */
export function GET() {
  const BOUND = selectedBinding();
  const m = vehicles().meta();
  const st = recommendationStatus();
  return json({
    ok: true,
    env: serverEnv().CI_ENV,
    commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.GIT_COMMIT || null,
    registry: { schema: m.schema, registry_version: m.registry_version, snapshot_id: m.snapshot_id, generated_as_of: m.generated_as_of, source: { repo: m.source.repo, branch: m.source.branch, commit: m.source.commit, path: m.source.path, sha256: m.source.sha256 }, synced_at: manifest.synced_at, models: m.models_total, in_slice: m.models_in_slice },
    catalogue_serving: { sha256: st.status === 'ready' && 'p2_serving_sha256' in BOUND ? BOUND.p2_serving_sha256 : null, revision: st.status === 'ready' && 'p2_revision' in BOUND ? BOUND.p2_revision : null },
    // Find My Car runs on P1's recommendation universe (U11), which is separate from the website browse projection above.
    recommendation: { status: st.status, release: BOUND.record, release_commit: (BOUND as Record<string, unknown>).record_commit ?? null, transport_commit: (BOUND as Record<string, unknown>).transport_commit ?? null, schema: BOUND.schema,
      engine_version: st.engine_version, transport_version: st.status === 'ready' ? st.transport_version : null, universe_version: st.universe_version,
      dataset_sha256: st.status === 'ready' ? st.dataset_sha256 : null, p3_artifact: (BOUND as Record<string, unknown>).p3_artifact ?? null, integrity: st.status === 'ready' },
    // customer_pii = accounts/OTP (still off). buyer_requests = consented request/contact forms that store name + mobile.
    features: { customer_pii: serverEnv().FEATURE_CUSTOMER_PII === 'true', buyer_requests: leadsEnabled(), lead_email: leadEmailEnabled() },
  });
}
