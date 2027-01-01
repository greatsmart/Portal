'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { chooseCookies } from '@/app/actions';
import { say } from './viewer';

type Choice = 'yes' | 'no' | null;
const Consent = createContext<{ choice: Choice; asking: boolean; ask: () => void }>({ choice: null, asking: false, ask: () => {} });
/** True only after the visitor tapped Accept. Anything that counts visits must check this first. */
export const useCounting = () => useContext(Consent).choice === 'yes';

/** Asks once whether we may count visits. Accept and Reject are the same size, and nothing is counted before an answer. */
export function ConsentProvider({ start, on, children }: { start: Choice; on: boolean; children: ReactNode }) {
  const [choice, setChoice] = useState<Choice>(start);
  const [asking, setAsking] = useState(on && start === null);
  const here = usePathname();

  useEffect(() => {
    if (!on || choice !== 'yes') return;
    void fetch('/api/seen', { method: 'POST', body: here, keepalive: true }).catch(() => {});
  }, [on, choice, here]);

  async function answer(yes: boolean) {
    setAsking(false);
    try {
      await chooseCookies(yes);
      setChoice(yes ? 'yes' : 'no');
      say(yes ? 'Thank you. You can change this at the bottom of any page.' : 'Nothing will be counted. You can change this at the bottom of any page.');
    } catch { setChoice('no'); }
  }

  return (
    <Consent value={{ choice, asking, ask: () => setAsking(true) }}>
      {children}
      {asking && (
        <section className="cookies" aria-label="Cookie choice">
          <div>
            <h2>May we count your visit?</h2>
            <p>It shows us which pages help people. No ads, and no recording of your screen. <Link href="/cookies">What we count</Link></p>
          </div>
          <div className="cookies-do">
            <button type="button" className="button button-quiet" onClick={() => void answer(false)}>Reject</button>
            <button type="button" className="button button-quiet" onClick={() => void answer(true)}>Accept</button>
          </div>
        </section>
      )}
    </Consent>
  );
}

export function CookieChoices({ className = 'link-button' }: { className?: string }) {
  const { ask } = useContext(Consent);
  return <button type="button" className={className} onClick={ask}>Cookie choices</button>;
}
