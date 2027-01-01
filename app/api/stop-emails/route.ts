import { stopEmails } from '@/lib/stop';

/** Mail apps call this when someone taps their own “Unsubscribe” button. */
export async function POST(request: Request) {
  const { searchParams: q } = new URL(request.url);
  return (await stopEmails(q.get('p'), q.get('k'), q.get('s'))) ? new Response('Stopped') : new Response('Not found', { status: 404 });
}
