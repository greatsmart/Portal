import { money } from './places.ts';
import type { SellerReport } from './types.ts';

/** Up to three things a seller can do next, the most useful first. */
export function tips(r: SellerReport): string[] {
  const found: string[] = [];
  if (r.reply_minutes !== null && r.reply_minutes > 1440) found.push('Answer new messages the same day. Buyers often write to several sellers and take the first good answer.');
  if (r.now.writers > 0 && r.now.deals === 0) found.push('Record a deal when you agree on something. Finished deals bring reviews, and both move you up in the search.');
  const dear = r.listings.find((l) => l.price && l.usual_price && l.price > l.usual_price * 1.25 && l.writers === 0);
  if (dear) found.push(`“${dear.title}” costs more than similar listings, which are around ${money(dear.usual_price!, dear.currency)}. Say what makes it worth it, or look at the price again.`);
  const quiet = r.listings.find((l) => l !== dear && l.visitors >= 10 && l.writers === 0);
  if (quiet) found.push(`People open “${quiet.title}” but don’t write. Clearer photos and every fee in the description usually help.`);
  if (r.now.visitors < 10 && r.listings.length > 0) found.push('Share your page on WhatsApp and Instagram. Every visit from there counts here too.');
  return found.slice(0, 3);
}
