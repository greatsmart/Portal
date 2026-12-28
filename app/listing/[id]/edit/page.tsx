import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ListingForm } from '@/components/listing-form';
import { getListing } from '@/lib/data';
import { myId } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Edit listing' };

export default async function EditListing({ params }: PageProps<'/listing/[id]/edit'>) {
  const [listing, mine] = [await getListing((await params).id), await myId()];
  if (!listing || !mine || listing.seller_id !== mine || listing.status === 'hidden') notFound();
  return <div className="narrow page"><h1>Edit listing</h1><ListingForm userId={mine} listing={listing} /></div>;
}
