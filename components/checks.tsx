'use client';

import { useRef, useState, type ReactNode } from 'react';
import { sendIdentity, sendPhoneCode, usePhoneCode } from '@/app/actions';
import { ID_KINDS } from '@/lib/identity';
import type { FormState } from '@/lib/types';
import { isLive } from '@/lib/supabase/config';
import { upload } from '@/lib/upload';
import { ActionForm, Submit } from './form';
import { CountrySelect } from './place';
import { shrink } from './photo-picker';

/** Two steps: where to send the code, then the code. */
export function PhoneProof({ country, human }: { country: string | null; human: ReactNode }) {
  const [sent, setSent] = useState(false);
  async function ask(before: FormState, form: FormData) {
    const result = await sendPhoneCode(before, form);
    if (result.done) setSent(true);
    return result;
  }
  return (
    <div className="stack">
      <ActionForm action={ask} className="stack">
        {human}
        <div className="pair">
          <label className="field"><span className="label">Country</span><CountrySelect value={country ?? 'NG'} /></label>
          <label className="field"><span className="label">Mobile number</span><input name="phone" type="tel" autoComplete="tel" inputMode="tel" required /></label>
        </div>
        <Submit className={sent ? 'button button-quiet' : 'button'}>{sent ? 'Send a new code' : 'Text me a code'}</Submit>
      </ActionForm>
      {sent && (
        <ActionForm action={usePhoneCode} className="stack">
          <label className="field"><span className="label">The code from the message</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={7} required /></label>
          <Submit>Confirm my number</Submit>
        </ActionForm>
      )}
    </div>
  );
}

function PrivatePhoto({ name, label, hint, face = false }: { name: string; label: string; hint: string; face?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ path?: string; busy?: boolean; error?: string }>({});
  async function add(file: File) {
    if (!isLive) return setState({ error: 'You can add photos when Portal launches.' });
    setState({ busy: true });
    try { setState({ path: await upload('identity', await shrink(file)) }); } catch { setState({ error: 'That photo couldn’t be added. Take a new one and try again.' }); }
  }
  return (
    <div className="field">
      <span className="label" id={`${name}-label`}>{label}</span>
      <p className="hint">{hint}</p>
      {state.path && <input type="hidden" name={name} value={state.path} />}
      <button type="button" className="button button-quiet" aria-describedby={`${name}-label`} disabled={state.busy} onClick={() => input.current?.click()}>{state.busy ? 'Adding…' : state.path ? 'Added. Change it' : 'Take or choose a photo'}</button>
      <input ref={input} type="file" accept="image/*" capture={face ? 'user' : undefined} hidden aria-labelledby={`${name}-label`}
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void add(file); }} />
      {state.error && <p className="notice notice-bad" role="alert">{state.error}</p>}
    </div>
  );
}

export function IdentityForm() {
  return (
    <ActionForm action={sendIdentity} className="stack">
      <label className="field"><span className="label">Full name, as on your ID</span><input name="legal_name" autoComplete="name" required minLength={3} maxLength={100} /></label>
      <label className="field"><span className="label">Which ID?</span>
        <select name="kind" required defaultValue=""><option value="" disabled>Choose one</option>{Object.entries(ID_KINDS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
      <PrivatePhoto name="document" label="Photo of the ID" hint="All four corners, and easy to read. On a NIN slip, cover the first seven digits of the number." />
      <PrivatePhoto name="face" label="Photo of your face" hint="Take it now, looking at the camera, without glasses or a cap." face />
      <label className="tick"><input type="checkbox" name="agree" required /> <span>Portal’s team may look at these photos to confirm who I am, and keep them safe for as long as the law asks.</span></label>
      <Submit>Send for checking</Submit>
    </ActionForm>
  );
}
