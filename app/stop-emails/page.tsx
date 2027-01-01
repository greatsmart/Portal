import type { Metadata } from 'next';
import Link from 'next/link';
import { stopFromLink } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';

export const metadata: Metadata = { title: 'Stop emails', robots: { index: false }, referrer: 'no-referrer' };

export default async function StopEmails({ searchParams }: PageProps<'/stop-emails'>) {
  const { p, k, s } = await searchParams;
  const what = k === 'weekly' ? 'your weekly report' : 'new matches for your searches';
  return (
    <div className="tight page">
      <h1>Stop these emails?</h1>
      <p className="lead">You won’t get any more emails about {what}. You don’t need to sign in.</p>
      <ActionForm action={stopFromLink} className="stack">
        <input type="hidden" name="p" value={String(p ?? '')} /><input type="hidden" name="k" value={String(k ?? '')} /><input type="hidden" name="s" value={String(s ?? '')} />
        <Submit className="button button-wide">Stop these emails</Submit>
      </ActionForm>
      <p>Changed your mind later? Turn them on again in <Link href="/account/searches">your account</Link>.</p>
    </div>
  );
}
