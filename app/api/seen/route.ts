import { cookies } from 'next/headers';
import { CHOICE, VISITOR } from '@/lib/consent';
import { record } from '@/lib/posthog';

/** Takes out names and ids, so only the kind of page is counted. */
const plain = (path: string) => path.split('/').slice(0, 4)
  .map((part, i, all) => (/^[0-9a-f-]{20,}$/i.test(part) || ((all[1] === 'u' || all[1] === 'm') && i === 2) ? ':one' : part)).join('/').slice(0, 80);

/** Counts one page view, only for visitors who tapped Accept. */
export async function POST(request: Request) {
  const store = await cookies();
  const id = store.get(VISITOR)?.value;
  const nothing = new Response(null, { status: 204 });
  if (store.get(CHOICE)?.value !== 'yes' || !id || request.headers.get('sec-fetch-site') !== 'same-origin') return nothing;
  const path = await request.text().catch(() => '');
  if (/^\/[\w\-/]*$/.test(path)) await record('$pageview', id, { $current_url: `https://portal${plain(path)}`, $pathname: plain(path) });
  return nothing;
}
