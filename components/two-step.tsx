'use client';

import { useState } from 'react';
import { finishTwoStep, startTwoStep, stopTwoStep } from '@/app/actions';
import { ActionForm, Submit } from './form';

export const CodeField = () => (
  <label className="field code-field">
    <span className="label">6-number code</span>
    <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required />
  </label>
);

export function TwoStep({ on }: { on: boolean }) {
  const [setup, setSetup] = useState<{ id: string; picture: string; key: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (on) {
    return (
      <details>
        <summary>Turn off two-step sign-in</summary>
        <ActionForm action={stopTwoStep} className="stack">
          <CodeField />
          <Submit className="button button-stop">Turn off</Submit>
        </ActionForm>
      </details>
    );
  }
  if (setup) {
    return (
      <div className="two-step">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.picture} alt="Square code to scan with your authenticator app" width={200} height={200} />
        <ActionForm action={finishTwoStep} className="stack">
          <p>Scan this with an authenticator app, such as Google Authenticator. On this phone already? Type this key into the app instead:</p>
          <p className="key">{setup.key.match(/.{1,4}/g)?.join(' ')}</p>
          <p className="hint">Save the key somewhere safe. If you lose your phone, it gets you back in.</p>
          <input type="hidden" name="factor" value={setup.id} />
          <CodeField />
          <Submit>Turn on</Submit>
        </ActionForm>
      </div>
    );
  }
  return (
    <>
      <button type="button" className="button" disabled={busy} onClick={async () => {
        setBusy(true);
        const made = await startTwoStep();
        setBusy(false);
        if (made.id && made.picture && made.key) setSetup({ id: made.id, picture: made.picture, key: made.key });
        else setError(made.error ?? 'Try again.');
      }}>Set up two-step sign-in</button>
      <div aria-live="polite">{error && <p className="notice notice-bad">{error}</p>}</div>
    </>
  );
}
