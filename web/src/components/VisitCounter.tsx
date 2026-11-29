'use client';
import { Analytics } from '@vercel/analytics/next';
import { stripVisitUrl } from '@/lib/analytics/visit-url';

export default function VisitCounter() {
  return <Analytics beforeSend={e => ({ ...e, url: stripVisitUrl(e.url) })} />;
}
