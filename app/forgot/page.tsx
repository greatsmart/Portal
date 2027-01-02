import type { Metadata } from 'next';
import { sendReset } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { HumanFields } from '@/components/human';

export const metadata: Metadata = { title: 'Reset your password' };

export default function Forgot() {
  return (
    <div className="tight page">
      <h1>Reset your password</h1>
      <ActionForm action={sendReset} className="stack">
        <label className="field"><span className="label">Email</span><input name="email" type="email" autoComplete="email" required /></label>
        <HumanFields />
        <Submit className="button button-wide">Email me a link</Submit>
      </ActionForm>
    </div>
  );
}
