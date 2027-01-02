/**
 * Counts requests in this server's memory. It slows a script down early and cheaply. The firm limits are in the database,
 * and a flood is stopped before it gets here, by the firewall.
 */
const seen = new Map<string, { from: number; n: number }>();

export function tooMany(key: string, most: number, seconds: number, now = Date.now()): boolean {
  const entry = seen.get(key);
  if (!entry || now - entry.from > seconds * 1000) {
    if (seen.size > 20_000) seen.clear();
    seen.set(key, { from: now, n: 1 });
    return false;
  }
  return (entry.n += 1) > most;
}
