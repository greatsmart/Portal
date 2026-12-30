/** Our own address, for links in emails and QR codes. It never comes from the request, which a visitor could fake. */
export function siteUrl() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.NEXT_PUBLIC_SITE_URL || (host ? `https://${host}` : 'http://localhost:3000')).replace(/\/$/, '');
}
