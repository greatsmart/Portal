import { setEmails } from '@/app/actions';
import { ActionForm, Submit } from './form';

export const EmailSwitch = ({ kind, on, children }: { kind: 'matches' | 'weekly'; on: boolean; children: React.ReactNode }) => (
  <ActionForm action={setEmails} className="email-switch">
    <input type="hidden" name="kind" value={kind} />
    <input type="hidden" name="on" value={on ? '0' : '1'} />
    <p>{children}</p>
    <Submit className="button button-quiet button-small">{on ? 'Turn emails off' : 'Turn emails on'}</Submit>
  </ActionForm>
);
