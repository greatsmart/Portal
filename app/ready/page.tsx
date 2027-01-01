import type { Metadata } from 'next';
import Link from 'next/link';
import { DoorButton, ReadyForm } from '@/components/survey';

export const metadata: Metadata = { robots: { index: true }, title: 'Are you ready for Portal?', description: 'Four quick questions, no name needed. Tell us if you would use Portal in Port Harcourt or anywhere else.', alternates: { canonical: '/ready' } };

export default function Ready() {
  return (
    <div className="narrow page">
      <h1>Would you use Portal?</h1>
      <p className="lead">Portal hasn’t opened yet. Four taps tell us how many people are ready, and where to open first.</p>
      <ReadyForm />
      <section className="section spaced">
        <h2>What should we build next?</h2>
        <p>None of these exist yet. Tap one to say what you think.</p>
        <div className="deal-do"><DoorButton door="pay" /><DoorButton door="app" /></div>
      </section>
      <p><Link href="/">Look around the preview</Link></p>
    </div>
  );
}
