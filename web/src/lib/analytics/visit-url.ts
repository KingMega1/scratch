/* Cookieless visit counting (Vercel Web Analytics) sends the page address. Everything after "?" or "#" is dropped
   first, so search terms and any other free text never leave the browser through this channel. */
export function stripVisitUrl(url: string): string {
  return url.split(/[?#]/)[0];
}
