import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Navon } from '@/components/navon';
import { requireMe } from '@/lib/guard';
import { navonOn } from '@/lib/navon';
import { trainingOn } from '@/lib/navon-training';

export const metadata: Metadata = { title: 'Ask Navon', robots: { index: false } };
export const maxDuration = 60;

export default async function NavonPage() {
  if (!navonOn()) redirect('/browse');
  await requireMe('/navon');
  return (
    <div className="narrow page">
      <h1>Ask Navon</h1>
      <p className="lead">Say what you need in your own words, and Navon searches Portal for you.</p>
      <p className="quiet">Navon is an AI and can make mistakes. It doesn’t check sellers, so see it before you pay. <Link href="/safety">Safety advice</Link></p>
      <Navon training={trainingOn()} />
    </div>
  );
}
