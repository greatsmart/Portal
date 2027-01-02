import type { Metadata } from 'next';
import { CookieChoices } from '@/components/consent';
import { Policy } from '@/components/legal';

export const metadata: Metadata = { robots: { index: true }, title: 'Cookie policy', description: 'The few cookies Portal uses, and how to say no to counting.', alternates: { canonical: '/cookies' } };

export default function Cookies() {
  return (
    <Policy title="Cookie policy" now="/cookies">
      <p>A cookie is a small note that a site keeps in your browser. Portal uses only its own. There are no advertising cookies, no tracking pixels and no recordings of your screen.</p>
      <p><CookieChoices className="button button-quiet" /></p>
      <h2>Always on, because the site needs them</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Name</th><th scope="col">What it does</th><th scope="col">How long</th></tr></thead>
        <tbody>
          <tr><th scope="row">sb-…-auth-token</th><td>Keeps you signed in. Scripts can’t read it.</td><td>30 days after your last visit</td></tr>
          <tr><th scope="row">portal_device</th><td>A random number set when you sign in, so we can notice one device acting as two people in a deal. Scripts can’t read it.</td><td>1 year</td></tr>
          <tr><th scope="row">portal_look</th><td>Remembers dark mode and text size, only if you change them</td><td>1 year</td></tr>
          <tr><th scope="row">portal_place</th><td>Remembers the place you chose to look in, only if you change it</td><td>1 year</td></tr>
          <tr><th scope="row">portal_preview</th><td>Keeps the preview message closed after you close it</td><td>Until you close the browser</td></tr>
          <tr><th scope="row">portal_choice</th><td>Remembers whether you tapped Accept or Reject</td><td>6 months</td></tr>
        </tbody>
      </table></div>
      <h2>Only if you tap Accept</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Name</th><th scope="col">What it does</th><th scope="col">How long</th></tr></thead>
        <tbody>
          <tr><th scope="row">portal_visitor</th><td>A random number, so one person opening ten pages counts as one visitor</td><td>6 months, or until you tap Reject</td></tr>
        </tbody>
      </table></div>
      <p>With Accept on, our server tells PostHog, a counting service, which kind of page was opened and that random number. It doesn’t send your name, account, search words or internet address.</p>
      <h2>Kept in your browser, never sent</h2>
      <p>Your data saver setting stays on this device. A form you haven’t finished is kept until you close the tab, without passwords or your date of birth.</p>
    </Policy>
  );
}
