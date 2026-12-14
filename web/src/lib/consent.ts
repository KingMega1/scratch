/* Cookie consent (register R4; wording pack 14 Nov 2026). Opt-in: everything non-essential is denied until the
   visitor says yes. The only thing stored without consent is this choice (and the language cookie). */
export const CONSENT_COOKIE = 'ci_consent';
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182; // 6 months
export const CONSENT_OPEN_EVENT = 'ci:consent-open';
export const CONSENT_CHANGE_EVENT = 'ci:consent-change';
/* ads is null when the visitor was never asked about advertising (ads switched off, or a choice saved before ads). */
export type Consent = { analytics: boolean; ads: boolean | null };

export function parseConsent(cookies: string): Consent | null {
  const m = cookies.match(/(?:^|;\s*)ci_consent=v1\.a([01])(?:\.d([01]))?\.\d+(?:;|$)/);
  return m ? { analytics: m[1] === '1', ads: m[2] == null ? null : m[2] === '1' } : null;
}
/* Value holds the choices and their timestamp, nothing else. The advertising part (.d0/.d1) is written only when
   the visitor was asked about advertising, so the value is unchanged while ads are off. */
export const serializeConsent = (c: { analytics: boolean; ads?: boolean | null }, now: number) =>
  `${CONSENT_COOKIE}=v1.a${c.analytics ? 1 : 0}${c.ads == null ? '' : `.d${c.ads ? 1 : 0}`}.${now}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax`;
