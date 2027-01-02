import type { Metadata } from 'next';
import { cameFromReset, setPassword } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Change your password' };

export default async function Password() {
  await requireMe('/account/password');
  const reset = await cameFromReset();
  return (
    <div className="tight page">
      <h1>Change your password</h1>
      <ActionForm action={setPassword} className="stack" clearWhenDone>
        {!reset && <label className="field"><span className="label">Current password</span><input name="current" type="password" autoComplete="current-password" required /></label>}
        <label className="field"><span className="label">New password</span><span className="hint">At least 10 characters. Every device will be signed out, this one too.</span><input name="password" type="password" autoComplete="new-password" required minLength={10} /></label>
        <Submit className="button button-wide">Change password</Submit>
      </ActionForm>
    </div>
  );
}
