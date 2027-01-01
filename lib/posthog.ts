import 'server-only';

/** Survey answers and page counts go to PostHog from our server, so none of its code runs on the page. */
export const countingOn = () => Boolean(process.env.POSTHOG_KEY);

/** Sends one anonymous event. No internet address, place, name or account goes with it. */
export async function record(event: string, id: string, properties: Record<string, string> = {}): Promise<boolean> {
  if (!countingOn()) return false;
  const response = await fetch(`${process.env.POSTHOG_HOST || 'https://us.i.posthog.com'}/i/v0/e/`, {
    method: 'POST', signal: AbortSignal.timeout(5000), headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: process.env.POSTHOG_KEY, event, distinct_id: id,
      properties: { ...properties, $process_person_profile: false, $geoip_disable: true, $ip: '0.0.0.0', $lib: 'portal-server' },
    }),
  }).catch(() => null);
  if (!response?.ok) console.error('count not accepted', response?.status ?? 'no answer');
  return Boolean(response?.ok);
}
