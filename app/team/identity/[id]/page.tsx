import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { TeamButton } from '@/components/tools';
import { isId, timeAgo } from '@/lib/catalog';
import { openIdentity, teamAccess } from '@/lib/data';
import { ID_KINDS } from '@/lib/identity';

export const metadata: Metadata = { title: 'Identity check', robots: { index: false } };

export default async function Identity({ params }: PageProps<'/team/identity/[id]'>) {
  const { id } = await params;
  if ((await teamAccess()) !== 'yes' || !isId(id)) notFound();
  const found = await openIdentity(id);
  if (!found) notFound();
  return (
    <div className="narrow page stack">
      <p><Link href="/team">Back to the team page</Link></p>
      <h1>{found.legal_name}</h1>
      <p>{ID_KINDS[found.kind as keyof typeof ID_KINDS]}, sent {timeAgo(found.sent_at)} by <Link href={`/u/${found.handle}`}>{found.name}</Link>. We have written down that you opened this.</p>
      <div className="id-photos">{found.photos.filter((url) => url !== null).map((url, i) => <figure key={url}><img src={url} alt={i ? 'Their face' : 'Their ID'} /><figcaption>{i ? 'Face' : 'ID'}</figcaption></figure>)}</div>
      <ul><li>Is the name the same, and the ID in date?</li><li>Is it the same face in both photos?</li><li>Does anything look edited, or like a photo of a screen?</li></ul>
      {found.status === 'waiting' ? (
        <div className="deal-do"><TeamButton action="confirm_identity" target={id} yes>It is them. Give the badge</TeamButton><TeamButton action="confirm_identity" target={id} yes={false}>Ask for new photos</TeamButton></div>
      ) : <p>{found.status === 'confirmed' ? 'Confirmed.' : 'We asked for new photos.'}</p>}
      <p className="quiet">The photos on this page stop loading after two minutes. Reload to see them again.</p>
    </div>
  );
}
