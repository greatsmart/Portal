'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { signUp } from '@/app/actions';
import { ageFrom } from '@/lib/age';
import { ActionForm, Submit } from './form';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * Joining starts with a date of birth, checked on this device. A child under 13 stops here: nothing they typed
 * is sent or stored anywhere.
 */
export function JoinForm({ next, human }: { next: string; human: ReactNode }) {
  const [born, setBorn] = useState('');
  const [step, setStep] = useState<'age' | 'child' | 'teen' | 'adult'>('age');
  const [error, setError] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (step !== 'age') title.current?.focus(); }, [step]);

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const two = (name: string) => String(form.get(name)).trim().padStart(2, '0');
    const date = `${String(form.get('year')).trim()}-${two('month')}-${two('day')}`;
    const age = ageFrom(date);
    if (age.is === 'wrong') return setError('Check the day, month and year.');
    if (age.is !== 'child') setBorn(date);
    setError('');
    setStep(age.is);
  }

  if (step === 'child') {
    return (
      <div className="stack">
        <h2 ref={title} tabIndex={-1}>You can’t join Portal yet</h2>
        <p>Portal isn’t for your age group. We haven’t kept anything you typed.</p>
        <p><Link href="/">Back to the home page</Link></p>
      </div>
    );
  }
  if (step === 'age') {
    return (
      <form className="stack" onSubmit={check} noValidate>
        <p className="quiet step">Step 1 of 2</p>
        <fieldset>
          <legend className="label">What is your date of birth?</legend>
          <p className="hint">We use it only to check your age, and we don’t keep the date.</p>
          <div className="born">
            <label className="field"><span>Day</span><input name="day" inputMode="numeric" autoComplete="bday-day" maxLength={2} aria-invalid={Boolean(error)} aria-describedby="born-error" /></label>
            <label className="field"><span>Month</span>
              <select name="month" autoComplete="bday-month" defaultValue="" aria-invalid={Boolean(error)} aria-describedby="born-error"><option value="" disabled>Choose</option>{MONTHS.map((name, i) => <option key={name} value={i + 1}>{name}</option>)}</select></label>
            <label className="field"><span>Year</span><input name="year" inputMode="numeric" autoComplete="bday-year" maxLength={4} aria-invalid={Boolean(error)} aria-describedby="born-error" /></label>
          </div>
        </fieldset>
        <div aria-live="polite" id="born-error">{error && <p className="notice notice-bad">{error}</p>}</div>
        <button className="button button-wide">Continue</button>
      </form>
    );
  }
  return (
    <ActionForm action={signUp} className="stack" draft="join">
      <p className="quiet step">Step 2 of 2</p>
      <h2 ref={title} tabIndex={-1} className="sr">Your details</h2>
      {human}
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="born" value={born} />
      <label className="field"><span className="label">Your name or business name</span><input name="name" autoComplete="name" required minLength={2} maxLength={60} /></label>
      <label className="field"><span className="label">Email</span><input name="email" type="email" autoComplete="email" required /></label>
      <label className="field"><span className="label">Password</span><span className="hint">At least 10 characters. Three or four random words work well.</span><input name="password" type="password" autoComplete="new-password" required minLength={10} /></label>
      {step === 'teen' && (
        <label className="tick"><input type="checkbox" name="guardian" required /> <span>My parent or guardian has read the <Link href="/terms" target="_blank">rules</Link> with me and agrees that I can join.</span></label>
      )}
      <label className="tick"><input type="checkbox" name="agree" required /> <span>I agree to the <Link href="/terms" target="_blank">terms of service</Link> and have read the <Link href="/privacy" target="_blank">privacy policy</Link>.</span></label>
      <Submit className="button button-wide" win="You’re in">Join Portal</Submit>
      <p className="hint">Joining is free. We only send emails you turn on, apart from the one that confirms your address.</p>
    </ActionForm>
  );
}
