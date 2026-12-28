import type { Metadata } from 'next';
import { saveRequest } from '@/app/actions';
import { AreaSelect, CategorySelect } from '@/components/fields';
import { ActionForm, Submit } from '@/components/form';
import { PostTabs } from '@/components/posts';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Post a request' };

export default async function NewRequest() {
  await requireMe('/requests/new');
  return (
    <div className="narrow page">
      <PostTabs now="request" />
      <h1>Post a request</h1>
      <p className="lead">Say what you need. Sellers who can help will message you.</p>
      <ActionForm action={saveRequest} className="stack">
        <label className="field"><span className="label">What kind of thing is it?</span><CategorySelect /></label>
        <label className="field">
          <span className="label">What are you looking for?</span>
          <span className="hint">For example, “Two-bedroom flat near Woji”.</span>
          <input name="title" required minLength={5} maxLength={90} />
        </label>
        <div className="pair">
          <label className="field"><span className="label">Area</span><AreaSelect /></label>
          <label className="field"><span className="label">Highest budget in naira</span><input name="budget" inputMode="numeric" placeholder="Optional" /></label>
        </div>
        <label className="field">
          <span className="label">Details</span>
          <span className="hint">When you need it and what matters most. Everyone can read this, so leave out your address and phone number.</span>
          <textarea name="details" rows={5} maxLength={1500} />
        </label>
        <Submit>Post request</Submit>
      </ActionForm>
    </div>
  );
}
