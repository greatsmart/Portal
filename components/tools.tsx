import Link from 'next/link';
import { REPORT_REASONS } from '@/lib/catalog';
import { deletePost, sendMessage, sendReport, teamAction } from '@/app/actions';
import { isLive } from '@/lib/supabase/config';
import { ActionForm, Submit } from './form';
import { QuickAsks } from './quick-asks';

export function MessageBox({ to, name, about, id, signedIn, here, starter }: {
  to: string; name: string; about?: 'listing' | 'request'; id?: string; signedIn: boolean; here: string; starter?: string;
}) {
  if (isLive && !signedIn) {
    return <Link className="button button-wide" href={`/sign-in?next=${encodeURIComponent(here)}`}>Sign in to message</Link>;
  }
  return (
    <ActionForm action={sendMessage} className="stack" draft={`to-${to}-${id ?? ''}`}>
      <input type="hidden" name="to" value={to} />
      {about && <input type="hidden" name={about} value={id} />}
      <label className="field">
        <span className="label">Your message</span>
        <textarea name="body" rows={3} maxLength={2000} required defaultValue={starter} />
      </label>
      {about === 'listing' && <QuickAsks />}
      <Submit className="button button-wide" win="Say hello">Send message</Submit>
    </ActionForm>
  );
}

const KIND_NAMES = { listing: 'listing', request: 'request', profile: 'person', post: 'post', comment: 'comment' };

export function ReportBox({ kind, target, open = false, short = false }: { kind: keyof typeof KIND_NAMES; target: string; open?: boolean; short?: boolean }) {
  return (
    <details className="report" open={open}>
      <summary>{short ? 'Report' : `Report this ${KIND_NAMES[kind]}`}</summary>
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

export function DeletePost({ id }: { id: string }) {
  return (
    <ActionForm action={deletePost} className="stack">
      <input type="hidden" name="id" value={id} />
      <p>This removes the post, its photos and its comments for good.</p>
      <Submit className="button button-stop">Delete post</Submit>
    </ActionForm>
  );
}

export function CloseAccount({ person }: { person: { id: string; name: string; closed?: boolean } }) {
  if (person.closed) return <TeamButton action="close_account" target={person.id} yes={false}>Open account again</TeamButton>;
  return (
    <details className="report">
      <summary>Account tools</summary>
      <p>{person.name} will no longer be able to post, write or be found.</p>
      <TeamButton action="close_account" target={person.id} yes>Close this account</TeamButton>
      <p>For the police, a court or a fraud case: keep everything, even if {person.name} deletes the account.</p>
      <TeamButton action="legal_hold" target={person.id} yes>Keep their records</TeamButton>
      <TeamButton action="legal_hold" target={person.id} yes={false}>The case is over</TeamButton>
      <p>If a phone company has given their number to someone new, let it be used again.</p>
      <TeamButton action="free_phone" target={person.id} yes>Free their phone number</TeamButton>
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
