// Texts a code to a phone. Off until both services have keys: one tells a real SIM from an internet number,
// the other sends on the transactional route under the sender name registered for Portal.

const e = process.env;
/** Countries we text. Every other country costs more and needs its own registered sender. */
export const smsCountries = () => (e.SMS_COUNTRIES || 'NG').split(',').map((c) => c.trim().toUpperCase());
export const smsOn = () => Boolean(e.TERMII_URL && e.TERMII_KEY && e.TERMII_SENDER && e.LOOKUP_KEY && e.LOOKUP_SECRET);

/** 'no' for internet numbers, house phones and the like. Null when the service didn't answer, which means: don't send. */
export async function isRealSim(phone: string): Promise<'yes' | 'no' | null> {
  const answer = await fetch(`https://lookups.twilio.com/v2/PhoneNumbers/${encodeURIComponent(phone)}?Fields=line_type_intelligence`, {
    headers: { Authorization: `Basic ${btoa(`${e.LOOKUP_KEY}:${e.LOOKUP_SECRET}`)}` }, signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  const found = answer?.ok ? await answer.json().catch(() => null) as { valid?: boolean; line_type_intelligence?: { type?: string | null } } | null : null;
  if (!found) { console.error('number lookup', answer?.status ?? 'no answer'); return null; }
  // 'unknown' has already passed Google's rules as a mobile number.
  return found.valid && ['mobile', 'unknown'].includes(found.line_type_intelligence?.type ?? 'unknown') ? 'yes' : 'no';
}

/** "dnd" is the transactional route. "generic" is for adverts: it skips many numbers and stops at night. */
export async function textCode(phone: string, code: string): Promise<boolean> {
  const answer = await fetch(new URL('/api/sms/send', e.TERMII_URL), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({
      api_key: e.TERMII_KEY, to: phone.replace('+', ''), from: e.TERMII_SENDER, channel: 'dnd', type: 'plain',
      sms: `${code} is your Portal code. It works for 10 minutes. Never share it. Portal will not ask you for it.`,
    }),
  }).catch(() => null);
  if (!answer?.ok) console.error('code not accepted', answer?.status ?? 'no answer');
  return Boolean(answer?.ok);
}
