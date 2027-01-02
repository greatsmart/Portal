import type { Metadata } from 'next';
import { askForCheck, hidePhone, saveProfile } from '@/app/actions';
import Link from 'next/link';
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
        <Submit>Save profile</Submit>
      </ActionForm>
      <section className="section">
        <h2>Phone number</h2>
        {account?.phone ? <>
          <p><strong>{account.phone}</strong> is on your page. Only signed-in members can open it, one at a time, to call you or write on WhatsApp.</p>
          <p><Link href="/account/checks">Change it</Link></p>
          <ActionForm action={hidePhone}><Submit className="button button-quiet">Hide my number</Submit></ActionForm>
        </> : <p>Members can’t call you yet. <Link href="/account/checks">Confirm your number</Link> with a code, and it shows on your page.</p>}
      </section>
      <section className="section">
        <h2>Checked badge</h2>
        {person.is_checked ? <p>Your page shows the Checked badge.</p> : asked ? <p>You have asked for a check. We will contact you to arrange it.</p> : (
          <>
            <p>The quick way is to <Link href="/account/checks">send a photo of your ID</Link>. Would you rather not? We can confirm who you are in person or on a call. Never send ID photos in a message.</p>
            <ActionForm action={askForCheck} className="stack">
              <label className="field"><span className="label">Best way and time to reach you</span><input name="note" maxLength={500} required /></label>
              <Submit className="button button-quiet">Ask for a check</Submit>
            </ActionForm>
          </>
        )}
      </section>
    </div>
  );
}
