import type { Metadata } from 'next';
import { askForCheck, deleteAccount, saveProfile } from '@/app/actions';
import { PlaceFields } from '@/components/place';
import { ActionForm, Submit } from '@/components/form';
import { PhotoPicker } from '@/components/photo-picker';
import { CATEGORIES, CATEGORY_KEYS } from '@/lib/catalog';
import { askedForCheck } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { myAccount } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Edit profile' };

export default async function EditProfile() {
  const person = await requireMe('/account/profile');
  const [asked, account] = await Promise.all([askedForCheck(), myAccount()]);
  return (
    <div className="narrow page">
      <h1>Your profile</h1>
      <p className="lead">This is the page people see when you say “find me on Portal”. {person.is_checked && 'Changing your name removes the Checked badge until we check again.'}</p>
      <ActionForm action={saveProfile} className="stack">
        <PhotoPicker userId={person.id} initial={person.avatar ? [person.avatar] : []} name="avatar" max={1} label="Your picture" hint="Your face or your logo. A square picture works best." />
        <label className="field"><span className="label">Name or business name</span><input name="name" required minLength={2} maxLength={60} defaultValue={person.name} /></label>
        <label className="field"><span className="label">Portal address</span><span className="hint">The end of your page’s link: /u/{person.handle}</span><input name="handle" required minLength={3} maxLength={30} autoCapitalize="none" spellCheck={false} defaultValue={person.handle} /></label>
        <fieldset className="ticks">
          <legend className="label">What do you offer?</legend>
          <p className="hint">We show you matching requests. Leave these empty if you are only here to buy.</p>
          {CATEGORY_KEYS.map((key) => (
            <label key={key} className="tick"><input type="checkbox" name="trades" value={key} defaultChecked={person.trades.includes(key)} /> <span>{CATEGORIES[key].name}</span></label>
          ))}
        </fieldset>
        <PlaceFields value={person} any="Not set" />
        <label className="field"><span className="label">About you</span><textarea name="about" rows={5} maxLength={600} defaultValue={person.about} /></label>
        <label className="field"><span className="label">Phone number</span><span className="hint">Optional. Write it as you would at home if you chose your country, or start with + and the country code. Only signed-in members can open it, one at a time, to call you or write on WhatsApp.</span><input name="phone" type="tel" autoComplete="tel" defaultValue={account?.phone ?? ''} /></label>
        <Submit>Save profile</Submit>
      </ActionForm>
      <section className="section">
        <h2>Checked badge</h2>
        {person.is_checked ? <p>Your page shows the Checked badge.</p> : asked ? <p>You have asked for a check. We will contact you to arrange it.</p> : (
          <>
            <p>We confirm who you are in person or on a call, then add the badge to your page. Don’t send ID documents through Portal.</p>
            <ActionForm action={askForCheck} className="stack">
              <label className="field"><span className="label">Best way and time to reach you</span><input name="note" maxLength={500} required /></label>
              <Submit className="button button-quiet">Ask for a check</Submit>
            </ActionForm>
          </>
        )}
      </section>
      <section className="section">
        <h2>Leave Portal</h2>
        <details>
          <summary>Delete my account</summary>
          <ActionForm action={deleteAccount} className="stack">
            <p>This deletes your profile, posts, listings, photos, requests, comments, reviews, deals, menu and all your conversations. The people you dealt with lose those deal records too. It can’t be undone.</p>
            <label className="field"><span className="label">Your password</span><input name="password" type="password" autoComplete="current-password" required /></label>
            <label className="field"><span className="label">Type “delete” to confirm</span><input name="confirm" autoComplete="off" required /></label>
            <Submit className="button button-stop">Delete my account</Submit>
          </ActionForm>
        </details>
      </section>
    </div>
  );
}
