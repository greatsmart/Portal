import type { Metadata } from 'next';
import { saveRequest } from '@/app/actions';
import { CategorySelect } from '@/components/fields';
import { PlaceAndPrice } from '@/components/place';
import { ActionForm, Submit } from '@/components/form';
import { PhoneFirst } from '@/components/phone-first';
import { PostTabs } from '@/components/posts';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Post a request' };

export default async function NewRequest() {
  const person = await requireMe('/requests/new');
  return (
    <div className="narrow page">
      <PostTabs now="request" />
      <h1>Post a request</h1>
      <p className="lead">Say what you need. Sellers who can help will message you.</p>
      <p className="quiet">If you are new, our team looks at your request before it shows.</p>
      <PhoneFirst />
      <ActionForm action={saveRequest} className="stack" draft="request">
        <label className="field"><span className="label">What kind of thing is it?</span><CategorySelect /></label>
        <label className="field">
          <span className="label">What are you looking for?</span>
          <span className="hint">For example, “Two-bedroom flat near the university”.</span>
          <input name="title" required minLength={5} maxLength={90} />
        </label>
        <PlaceAndPrice value={person} name="budget" label="Highest budget" hint="Optional" />
        <label className="field">
          <span className="label">Details</span>
          <span className="hint">When you need it and what matters most. Everyone can read this, so leave out your address and phone number.</span>
          <textarea name="details" rows={5} maxLength={1500} />
        </label>
        <Submit win="Let sellers find me">Post request</Submit>
      </ActionForm>
    </div>
  );
}
