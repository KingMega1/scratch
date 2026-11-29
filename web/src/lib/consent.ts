/* Cookie consent (register R4; wording pack 14 Nov 2026). Opt-in: everything non-essential is denied until the
   visitor says yes. The only thing stored without consent is this choice (and the language cookie). */
export const CONSENT_COOKIE = 'ci_consent';
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182; // 6 months
export const CONSENT_OPEN_EVENT = 'ci:consent-open';
export type Consent = { analytics: boolean };

export function parseConsent(cookies: string): Consent | null {
  const m = cookies.match(/(?:^|;\s*)ci_consent=v1\.a([01])\.\d+(?:;|$)/);
  return m ? { analytics: m[1] === '1' } : null;
}
/* Value holds the choice and its timestamp, nothing else. */
export const serializeConsent = (c: Consent, now: number) =>
  `${CONSENT_COOKIE}=v1.a${c.analytics ? 1 : 0}.${now}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
