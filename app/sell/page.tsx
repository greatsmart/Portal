import type { Metadata } from 'next';
import { ListingForm } from '@/components/listing-form';
import { PhoneFirst } from '@/components/phone-first';
import { PostTabs } from '@/components/posts';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Post a listing' };

export default async function Sell() {
  const person = await requireMe('/sell');
  return (
    <div className="narrow page">
      <PostTabs now="sell" />
      <h1>Post a listing</h1>
      <p className="lead">Posting is free. Buyers message you directly.</p>
      <p className="quiet">We check homes, land, rooms and car hire before they show, and the first three listings of a new seller. You will see the answer on your listing.</p>
      <PhoneFirst />
      <ListingForm userId={person.id} home={person} />
    </div>
  );
}
