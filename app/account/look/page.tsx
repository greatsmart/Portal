import type { Metadata } from 'next';
import { LookSwitch } from '@/components/look';

export const metadata: Metadata = { title: 'Dark mode and text size' };

export default function LookPage() {
  return (
    <div className="narrow page">
      <h1>Dark mode and text size</h1>
      <p className="lead">This changes only how Portal looks on this device.</p>
      <LookSwitch />
      <p className="quiet">Animations follow your device. To stop them, turn on “reduce motion” in your phone or computer’s settings.</p>
    </div>
  );
}
