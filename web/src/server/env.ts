import 'server-only';
import { z } from 'zod';
import { deployEnv } from '@/lib/deploy-env';

/* Server-only environment. Validated once; secrets never cross into client bundles (no NEXT_PUBLIC_ prefix). */
const Env = z.object({
  CI_ENV: z.enum(['local', 'preview', 'staging', 'production']).default('local'),
  FEATURE_CUSTOMER_PII: z.enum(['true', 'false']).default('false'),
  // Buyer requests / contact form (name + mobile with explicit consent). Separate from FEATURE_CUSTOMER_PII (accounts/OTP).
  // Off unless set; production turns on only with the owner's approval.
  FEATURE_LEADS: z.enum(['true', 'false']).default('false'),
  // Email copy of the instant answer to buyers who ask for it. Off unless set; needs the sending account's API key too.
  FEATURE_LEAD_EMAIL: z.enum(['true', 'false']).default('false'),
  // Google AdSense on content pages. Off unless set; production turns on only with the owner's approval.
  FEATURE_ADSENSE: z.enum(['true', 'false']).default('false'),
  ADMIN_BASIC_AUTH_USER: z.string().optional(),
  ADMIN_BASIC_AUTH_PASS: z.string().optional(),
});
let env: z.infer<typeof Env> | null = null;
export function serverEnv() {
  if (!env) {
    const e = { ...process.env };
    if (!e.CI_ENV) e.CI_ENV = deployEnv(); // an invalid explicit CI_ENV still fails validation below
    env = Env.parse(Object.fromEntries(Object.entries(e).filter(([, v]) => v !== '')));
  }
  return env;
}

/* Lead forms render and accept submissions only when the flag is on AND the private store is connected. */
export function leadsEnabled(): boolean {
  return serverEnv().FEATURE_LEADS === 'true' && !!process.env.BLOB_READ_WRITE_TOKEN;
}

/* Email answer: leads on, flag on, and the sending service key present (Resend; key is never logged or sent to the client). */
export function leadEmailEnabled(): boolean {
  return leadsEnabled() && serverEnv().FEATURE_LEAD_EMAIL === 'true' && !!process.env.RESEND_API_KEY;
}

/* Google AdSense. 'off': flag not set. 'live': flag on and a valid publisher ID (ca-pub-…) and ad unit ID are set.
   'placeholder': flag on without valid IDs, outside production only, so placements can be reviewed on a preview.
   IDs are read from ADSENSE_CLIENT / ADSENSE_SLOT; an invalid value never reaches the page. */
export type AdsMode = 'off' | 'placeholder' | 'live';
export function adsConfig(): { mode: AdsMode; client: string | null; slot: string | null } {
  const off = { mode: 'off' as const, client: null, slot: null };
  if (serverEnv().FEATURE_ADSENSE !== 'true') return off;
  const client = /^ca-pub-\d{16}$/.test(process.env.ADSENSE_CLIENT ?? '') ? process.env.ADSENSE_CLIENT! : null;
  const slot = /^\d{6,12}$/.test(process.env.ADSENSE_SLOT ?? '') ? process.env.ADSENSE_SLOT! : null;
  if (client && slot) return { mode: 'live', client, slot };
  return serverEnv().CI_ENV === 'production' ? off : { mode: 'placeholder', client: null, slot: null };
}
