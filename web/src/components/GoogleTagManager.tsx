/* Google Tag Manager (CEO request 9 Nov). Loaded on the production site only, so preview and CI traffic
   never reaches the container. The site's own analytics already push GTM-compatible events into the same
   window.dataLayer (ids and keys only, never the buyer's words; see lib/analytics). */
export const GTM_ID = 'GTM-5WVQ2M7S';

/* Consent Mode v2: defaults are denied and set BEFORE the container loads. A stored analytics "yes" upgrades
   analytics_storage; the ad_* signals are granted only by a stored advertising "yes" (.d1), which the banner asks for
   only while AdSense is switched on. Any non-Google tag added in GTM must require consent there. */
const boot = `window.dataLayer=window.dataLayer||[];function gtag(){window.dataLayer.push(arguments);}
gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
if(/(?:^|;\\s*)ci_consent=v1\\.a1\\./.test(document.cookie))gtag('consent','update',{analytics_storage:'granted'});
if(/(?:^|;\\s*)ci_consent=v1\\.a[01]\\.d1\\./.test(document.cookie))gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted'});
window.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});
var j=document.createElement('script');j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id=${GTM_ID}';document.head.appendChild(j);`;

/* The container is injected by the boot script itself: React hoists a rendered <script async src> above inline
   scripts, which would let the container start before the consent default exists. */
export function GtmHead() {
  return <script dangerouslySetInnerHTML={{ __html: boot }} />;
}
