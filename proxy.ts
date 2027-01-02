import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { tooMany } from '@/lib/pace';
import { SUPABASE_URL, isLive } from '@/lib/supabase/config';
import { SUPABASE_KEY } from '@/lib/supabase/key';
import { locked } from '@/lib/supabase/cookies';
import { visitorIp } from '@/lib/visitor-ip';

/** Tells the browser to run only scripts we sent with this page, and to talk only to us and our database. */
function rules(nonce: string, secure: boolean) {
  const files = isLive ? ` ${new URL(SUPABASE_URL).origin}` : '';
  const dev = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data:${files}`,
    `media-src 'self' blob:${files}`,
    `connect-src 'self'${files}`,
    "font-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(secure ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

const slowDown = () => new NextResponse('Too many requests. Wait a few seconds, then try again.', { status: 429, headers: { 'Retry-After': '10' } });

// Sets the security rules for each page, and keeps people signed in by refreshing their session before it loads.
export async function proxy(request: NextRequest) {
  // With Cloudflare in front, requests that go round it are turned away. Vercel's own daily job has its own secret.
  const edge = process.env.EDGE_KEY;
  if (edge && request.nextUrl.pathname !== '/api/daily' && request.headers.get('x-edge-key') !== edge) return new NextResponse('Not found', { status: 404 });
  request.headers.delete('x-edge-key');
  // Very loose, because thousands of people on one mobile network can share an address. It only stops a flood.
  const ip = visitorIp(request.headers);
  if (ip && tooMany(`ip:${ip}`, 2000, 10)) return slowDown();
  const csp = rules(btoa(crypto.randomUUID()), request.nextUrl.protocol === 'https:');
  request.headers.set('Content-Security-Policy', csp);
  const next = () => {
    const made = NextResponse.next({ request });
    made.headers.set('Content-Security-Policy', csp);
    return made;
  };
  let response = next();
  if (!isLive) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        items.forEach(({ name, value }) => request.cookies.set(name, value));
        response = next();
        items.forEach(({ name, value, options }) => response.cookies.set(name, value, locked(options)));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  // The tighter limit follows the person, so nobody pays for what a neighbour does.
  // A page quietly loads the pages it links to, about 40 at once. Those count apart, or a quick reader would be stopped.
  const ahead = request.method === 'GET' && request.headers.get('sec-fetch-dest') === 'empty';
  if (data && tooMany(`${ahead ? 'ahead' : 'person'}:${data.claims.sub}`, ahead ? 1000 : 200, 10)) return slowDown();
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|.*\\.(?:svg|png|ico|webp|mp4|webmanifest|txt|xml)$).*)'],
};
