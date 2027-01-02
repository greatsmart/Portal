import { NextResponse, type NextRequest } from 'next/server';
import { safePath } from '@/lib/catalog';
import { noteSession } from '@/lib/session-facts';
import { isLive } from '@/lib/supabase/config';
import { db } from '@/lib/supabase/server';

// Links in our emails land here with a one-time code, which signs the person in.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const next = safePath(request.nextUrl.searchParams.get('next'));
  if (isLive && code) {
    const { error } = await (await db()).auth.exchangeCodeForSession(code);
    if (!error) {
      await noteSession();
      return NextResponse.redirect(new URL(next, request.nextUrl.origin));
    }
  }
  return NextResponse.redirect(new URL('/sign-in?link=expired', request.nextUrl.origin));
}
