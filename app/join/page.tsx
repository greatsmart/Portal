import type { Metadata } from 'next';
import Link from 'next/link';
import { signUp } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { safePath } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Join Portal' };

export default async function Join({ searchParams }: PageProps<'/join'>) {
  const to = safePath((await searchParams).next, '/account/profile');
  return (
    <div className="tight page">
      <h1>Join Portal</h1>
      <p className="lead">One free account to buy, rent, hire and sell.</p>
      <ActionForm action={signUp} className="stack">
        <input type="hidden" name="next" value={to === '/account' ? '/account/profile' : to} />
        <label className="field"><span className="label">Your name or business name</span><input name="name" autoComplete="name" required minLength={2} maxLength={60} /></label>
        <label className="field"><span className="label">Email</span><input name="email" type="email" autoComplete="email" required /></label>
        <label className="field"><span className="label">Password</span><span className="hint">At least 10 characters. Three or four random words work well.</span><input name="password" type="password" autoComplete="new-password" required minLength={10} /></label>
        <label className="tick"><input type="checkbox" name="agree" required /> <span>I agree to the <Link href="/terms">rules</Link> and have read <Link href="/privacy">how my data is used</Link>.</span></label>
        <Submit className="button button-wide">Join Portal</Submit>
      </ActionForm>
      <p>Already a member? <Link href={`/sign-in?next=${encodeURIComponent(to)}`}>Sign in</Link></p>
    </div>
  );
}
