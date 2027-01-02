import { isId } from '@/lib/catalog';
import { isSigned } from '@/lib/signature';
import { admin, serverReady } from '@/lib/supabase/admin';

type Event = { event?: string; data?: { id?: number | string; reference?: string; amount?: number; currency?: string } };

/**
 * For the payment company's server. Closed until PAYSTACK_WEBHOOK_SECRET is set, and nothing on the site takes money yet.
 * The database checks the amount, counts each message once and never charges the same thing twice.
 */
export async function POST(request: Request) {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET;
  if (!secret || !serverReady()) return new Response('Not found', { status: 404 });
  const raw = await request.text();
  if (raw.length > 100_000 || !isSigned(request.headers.get('paystack-signature'), raw, secret)) return new Response('Not accepted', { status: 401 });
  let message: Event;
  try { message = JSON.parse(raw); } catch { return new Response('Not accepted', { status: 400 }); }
  const { id, reference, amount, currency } = message.data ?? {};
  if (message.event !== 'charge.success' || !id || !reference || !isId(reference)) return new Response('Nothing to do');
  // Amounts arrive in kobo. Anything that isn't a whole naira can't be ours, so it goes to the team as 0.
  const whole = Number.isInteger(amount) && amount! % 100 === 0 ? amount! / 100 : 0;
  const { data, error } = await admin().rpc('settle_payment', { event: `paystack:${id}`, reference, amount: whole, currency: String(currency) });
  // An error makes the payment company try again later. Trying again is safe.
  if (error) { console.error('payment not recorded', error.code); return new Response('Try again', { status: 500 }); }
  return new Response(String(data));
}
