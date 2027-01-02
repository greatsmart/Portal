import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListingForm } from '@/components/listing-form';
import { getListing, myListingCheck } from '@/lib/data';
import { myId } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Edit listing' };

export default async function EditListing({ params }: PageProps<'/listing/[id]/edit'>) {
  const [listing, mine] = [await getListing((await params).id), await myId()];
  const check = listing?.status === 'hidden' ? await myListingCheck(listing.id) : null;
  if (!listing || !mine || listing.seller_id !== mine || (listing.status === 'hidden' && !(check && check.status !== 'approved'))) notFound();
  return <div className="narrow page"><h1>Edit listing</h1><p className="lead">If you change the words, photos, place or kind, our team may need to look at it again before it shows.</p><ListingForm userId={mine} listing={listing} /></div>;
}
