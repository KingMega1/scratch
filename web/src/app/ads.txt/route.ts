import { adsConfig } from '@/server/env';

/* ads.txt for Google AdSense. Served only while ads are live; the publisher ID comes from ADSENSE_CLIENT
   (ca-pub-… -> pub-…), never from code. f08c47fec0942fa0 is Google's published certification authority ID. */
export const dynamic = 'force-dynamic';
export function GET() {
  const a = adsConfig();
  if (a.mode !== 'live' || !a.client) return new Response('Not found\n', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  return new Response(`google.com, ${a.client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`, {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
