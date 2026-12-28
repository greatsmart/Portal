import type { Metadata } from 'next';
import { ListingForm } from '@/components/listing-form';
import { requireMe } from '@/lib/guard';
import { isLive } from '@/lib/supabase/config';

export const metadata: Metadata = { title: 'Post a listing' };

export default async function Sell() {
  const person = isLive ? await requireMe('/sell') : null;
  return (
    <div className="narrow page">
      <h1>Post a listing</h1>
      <p className="lead">Posting is free. Buyers message you directly.</p>
      <ListingForm userId={person?.id ?? null} />
    </div>
  );
}
