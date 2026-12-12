import { z } from 'zod';

/* Buyer requests, contact messages and result feedback. Shared by the forms (client) and the API (server).
   consent_version is bumped whenever the consent wording in growth.ts changes, so every stored record says what was agreed to. */
export const CONSENT_VERSION = 'C2-2026-12-13'; // C2 adds the optional 'email me the answer' consent
// Pages cached before a bump still post the previous version; both stay accepted and stored as sent.
export const ACCEPTED_CONSENT_VERSIONS = ['C1-2026-12-11', CONSENT_VERSION] as const;
export const WANTS = ['price', 'test_drive', 'finance'] as const;
export const TIMINGS = ['now', 'soon', 'later'] as const;
export const TOPICS = ['buyer', 'business', 'correction', 'press', 'other'] as const;
export const FB_REASONS = ['price', 'missing', 'fit', 'budget', 'other'] as const;
export const LEAD_SOURCES = ['fmc', 'car_page', 'contact'] as const;

/* Egyptian mobile: 010/011/012/015 + 8 digits; accepts +20 / 0020 / 20 prefixes and spaces or dashes. */
export function normalizeEgMobile(raw: string): string | null {
  const d = raw.replace(/[\s\-().]/g, '').replace(/^(\+|00)?20(?=1)/, '0');
  return /^01[0125]\d{8}$/.test(d) ? d : null;
}
const phone = z.string().max(24).transform((v, ctx) => {
  const n = normalizeEgMobile(v);
  if (!n) { ctx.addIssue({ code: 'custom', message: 'phone' }); return z.NEVER; }
  return n;
});
const shortText = (max: number) => z.string().trim().max(max);
const optEmail = z.union([z.literal(''), z.string().trim().max(160).email()]).optional();
const id = z.string().regex(/^[A-Za-z0-9_.:\/-]{1,120}$/); // P1 model ids look like "haval/h7"

export const LeadInput = z.object({
  kind: z.literal('buyer'),
  source: z.enum(LEAD_SOURCES),
  locale: z.enum(['ar', 'en']),
  car_id: id,
  car_label: shortText(120),
  wants: z.array(z.enum(WANTS)).min(1).max(3),
  name: shortText(80).min(2),
  phone,
  email: optEmail,
  city: shortText(60).optional(),
  timing: z.enum(TIMINGS).optional(),
  consent_contact: z.literal(true),
  consent_dealer: z.boolean(),
  consent_email: z.boolean().optional(), // separate, optional: email the instant answer to the address given
  consent_version: z.enum(ACCEPTED_CONSENT_VERSIONS),
  result_id: z.string().max(120).nullable().optional(),
  share_r: z.string().regex(/^[A-Za-z0-9_-]{1,4000}$/).nullable().optional(),
  other_ids: z.array(id).max(6).optional(),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_\-.]*$/),
  hp: z.string().max(0).optional(), // honeypot: must stay empty
});

export const ContactInput = z.object({
  kind: z.literal('contact'),
  source: z.literal('contact'),
  locale: z.enum(['ar', 'en']),
  topic: z.enum(TOPICS),
  name: shortText(80).min(2),
  phone: z.union([z.literal(''), phone]).optional(),
  email: optEmail,
  company: shortText(120).optional(),
  message: shortText(2000).min(5),
  consent_contact: z.literal(true),
  consent_version: z.enum(ACCEPTED_CONSENT_VERSIONS),
  page: z.string().max(200).regex(/^\/[A-Za-z0-9/_\-.]*$/),
  hp: z.string().max(0).optional(),
}).refine(v => !!v.phone || !!v.email, { message: 'contact', path: ['phone'] });

export const FeedbackInput = z.object({
  locale: z.enum(['ar', 'en']),
  useful: z.boolean(),
  reasons: z.array(z.enum(FB_REASONS)).max(5).default([]),
  result_id: z.string().max(120).nullable().optional(),
  hero_id: id.nullable().optional(),
  mode: z.string().max(40).nullable().optional(),
});

export type LeadInputT = z.infer<typeof LeadInput>;
export type ContactInputT = z.infer<typeof ContactInput>;
export type FeedbackInputT = z.infer<typeof FeedbackInput>;
