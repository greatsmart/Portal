import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { SUPABASE_KEY, SUPABASE_URL, isLive } from '@/lib/supabase/config';
import { locked } from '@/lib/supabase/cookies';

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

// Sets the security rules for each page, and keeps people signed in by refreshing their session before it loads.
export async function proxy(request: NextRequest) {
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
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|.*\\.(?:svg|png|ico|webp|mp4|webmanifest|txt|xml)$).*)'],
};
