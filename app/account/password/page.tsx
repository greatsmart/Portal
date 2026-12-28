import type { Metadata } from 'next';
import { setPassword } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Change your password' };

export default async function Password() {
  await requireMe('/account/password');
  return (
    <div className="tight page">
      <h1>Change your password</h1>
      <ActionForm action={setPassword} className="stack" clearWhenDone>
        <label className="field"><span className="label">New password</span><span className="hint">At least 8 characters.</span><input name="password" type="password" autoComplete="new-password" required minLength={8} /></label>
        <Submit className="button button-wide">Change password</Submit>
      </ActionForm>
    </div>
  );
}
