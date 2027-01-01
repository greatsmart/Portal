'use client';

import { useState } from 'react';
import { answerDoor, answerReady, openedDoor } from '@/app/actions';
import { ANSWERS, DOORS, READY, type Door } from '@/lib/survey';
import { ActionForm, Submit } from './form';
import { Icon } from './icons';
import { Sheet } from './sheet';

/** A button for something we might build. It says at once that it isn't built, then asks whether people want it. */
export function DoorButton({ door, className = 'button button-quiet' }: { door: Door; className?: string }) {
  return <Sheet className={className} title={DOORS[door].title} button={DOORS[door].button} onOpen={() => void openedDoor(door).catch(() => {})}><Ask door={door} /></Sheet>;
}
function Ask({ door }: { door: Door }) {
  const [state, setState] = useState<'ask' | 'busy' | 'thanks' | 'failed'>('ask');
  const { text, ask } = DOORS[door];
  async function answer(key: string) {
    setState('busy');
    const result = await answerDoor(door, key).catch(() => ({ error: 'failed' }));
    setState(result.error ? 'failed' : 'thanks');
  }
  if (state === 'thanks') return <p className="notice notice-good" role="status"><Icon name="check" />Thank you. Your answer has been counted.</p>;
  return (
    <div className="stack">
      <p>{text}</p>
      <fieldset className="stack">
        <legend className="label">{ask}</legend>
        <div className="answers">
          {Object.entries(ANSWERS).map(([key, name]) => <button key={key} type="button" className="button button-quiet" disabled={state === 'busy'} onClick={() => void answer(key)}>{name}</button>)}
        </div>
      </fieldset>
      {state === 'failed' && <p className="notice notice-bad" role="alert">That didn’t send. Check your connection and try again.</p>}
      <p className="hint">Only your answer is sent, without your name or account.</p>
    </div>
  );
}

export function ReadyForm() {
  return (
    <ActionForm action={answerReady} className="stack ready" clearWhenDone>
      {Object.entries(READY).map(([name, { ask, options }]) => (
        <fieldset key={name}>
          <legend className="label">{ask}</legend>
          <div className="picks">
            {Object.entries(options).map(([value, label]) => (
              <label key={value} className="pick"><input type="radio" name={name} value={value} required /><span>{label}</span></label>
            ))}
          </div>
        </fieldset>
      ))}
      <Submit win="Count me in">Send my answer</Submit>
      <p className="hint">Only these four answers are sent, without your name, account or exact place.</p>
    </ActionForm>
  );
}
