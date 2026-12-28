import Link from 'next/link';
import { REPORT_REASONS } from '@/lib/catalog';
import { sendMessage, sendReport, teamAction } from '@/app/actions';
import { isLive } from '@/lib/supabase/config';
import { ActionForm, Submit } from './form';

export function MessageBox({ to, name, about, id, signedIn, here, starter }: {
  to: string; name: string; about?: 'listing' | 'request'; id?: string; signedIn: boolean; here: string; starter?: string;
}) {
  if (isLive && !signedIn) {
    return <Link className="button button-wide" href={`/sign-in?next=${encodeURIComponent(here)}`}>Sign in to message</Link>;
  }
  return (
    <ActionForm action={sendMessage} className="stack">
      <input type="hidden" name="to" value={to} />
      {about && <input type="hidden" name={about} value={id} />}
      <label className="field">
        <span className="label">Message {name}</span>
        <textarea name="body" rows={3} maxLength={2000} required defaultValue={starter} />
      </label>
      <Submit className="button button-wide">Send message</Submit>
    </ActionForm>
  );
}

export function ReportBox({ kind, target }: { kind: 'listing' | 'request' | 'profile'; target: string }) {
  return (
    <details className="report">
      <summary>Report this {kind === 'profile' ? 'person' : kind}</summary>
      <ActionForm action={sendReport} className="stack" clearWhenDone>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="target" value={target} />
        <label className="field">
          <span className="label">What is wrong?</span>
          <select name="reason" required defaultValue="">
            <option value="" disabled>Choose a reason</option>
            {Object.entries(REPORT_REASONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="label">Details</span>
          <textarea name="details" rows={3} maxLength={1000} />
        </label>
        <Submit className="button button-quiet">Send report</Submit>
      </ActionForm>
    </details>
  );
}

export function TeamButton({ action, target, yes, children }: { action: string; target: string; yes: boolean; children: React.ReactNode }) {
  return (
    <ActionForm action={teamAction}>
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="yes" value={yes ? '1' : '0'} />
      <Submit className="button button-quiet button-small">{children}</Submit>
    </ActionForm>
  );
}
