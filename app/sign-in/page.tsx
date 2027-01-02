import type { Metadata } from 'next';
import Link from 'next/link';
import { signIn } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { safePath } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignIn({ searchParams }: PageProps<'/sign-in'>) {
  const { next, link, changed } = await searchParams;
  const to = safePath(next);
  return (
    <div className="tight page">
      <h1>Sign in</h1>
      {link && <p className="notice notice-bad">That link has expired or was already used. Sign in, or ask for a new link.</p>}
      {changed && <p className="notice notice-good">Password changed. Every device has been signed out, so sign in with the new one.</p>}
      <ActionForm action={signIn} className="stack">
        <input type="hidden" name="next" value={to} />
        <label className="field"><span className="label">Email</span><input name="email" type="email" autoComplete="email" required /></label>
        <label className="field"><span className="label">Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        <Submit className="button button-wide">Sign in</Submit>
      </ActionForm>
      <p><Link href="/forgot">Forgot your password?</Link></p>
      <p>New here? <Link href={`/join?next=${encodeURIComponent(to)}`}>Join Portal</Link></p>
    </div>
  );
}
