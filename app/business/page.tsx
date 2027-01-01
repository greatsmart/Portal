import type { Metadata } from 'next';
import Link from 'next/link';
import { Policy } from '@/components/legal';
import { BUSINESS } from '@/lib/business';

export const metadata: Metadata = { robots: { index: true }, title: 'Who runs Portal', description: 'The business behind Portal and how to reach it.', alternates: { canonical: '/business' } };

const ROWS = [['name', 'Registered name'], ['number', 'Registration number'], ['address', 'Address'], ['email', 'Email'], ['phone', 'Phone']] as const;

export default function Business() {
  const missing = ROWS.some(([key]) => !BUSINESS[key]);
  return (
    <Policy title="Who runs Portal" now="/business">
      <p>Portal is made in Port Harcourt, Rivers State, Nigeria.</p>
      <dl className="details">{ROWS.map(([key, name]) => <div key={key}><dt>{name}</dt><dd>{BUSINESS[key] ?? 'To be added before launch'}</dd></div>)}</dl>
      {missing && <p className="notice">Portal isn’t open yet. These details must be complete before anyone can sign up.</p>}
      <h2>Something wrong with a post or a person?</h2>
      <p>Use “Report” on the post, comment or profile. It reaches the Portal team with everything we need to look into it. For advice on staying safe, read <Link href="/safety">Stay safe</Link>.</p>
      <h2>Pictures on Portal</h2>
      <p>Members post their own photos and videos. The sample pictures in this preview are free stock photos, each with its licence on <Link href="/photo-credits">photo credits</Link>.</p>
    </Policy>
  );
}
