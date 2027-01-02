/** Where a request comes from. Cloudflare's own header counts only when proxy.ts has checked that Cloudflare really sent it. */
export const visitorIp = (headers: Headers): string | null =>
  (process.env.EDGE_KEY ? headers.get('cf-connecting-ip') : null) ?? headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null;
