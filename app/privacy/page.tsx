import type { Metadata } from 'next';
import Link from 'next/link';
import { Policy } from '@/components/legal';
import { SERVICES } from '@/lib/business';
import { navonOn } from '@/lib/navon';
import { trainingOn } from '@/lib/navon-training';

export const metadata: Metadata = { robots: { index: true }, title: 'Privacy policy', description: 'What Portal keeps, who can see it, every company it goes to, and how to delete it.', alternates: { canonical: '/privacy' } };

export default function Privacy() {
  return (
    <Policy title="Privacy policy" now="/privacy">
      <p>In short: we keep what Portal needs to work, we don’t sell it, we count visits only if you say yes, and you can leave whenever you like. A few records of finished deals stay for as long as the law asks.</p>
      <h2>What we ask for, and why</h2>
      <ul>
        <li>To join: your name, email address and a password. We need these to give you an account.</li>
        <li>Your date of birth, to check your age. We don’t keep the date.</li>
        <li>A mobile number, before you post, write first or make a deal. We text a code to it, and one number opens one account.</li>
        <li>If you choose: a picture, your city, and what you post or write.</li>
        <li>A photo of your ID and your face, if you want the Checked badge this way, offer a home, land, a room or car hire, or make a deal of ₦5 million or more.</li>
        <li>Photos of papers, such as an owner’s letter or a vehicle licence, if you offer a home, land, a room or a car.</li>
        <li>We don’t ask for your contacts, exact location or bank details.</li>
      </ul>
      <h2 id="age">Children and teenagers</h2>
      <p>Nobody under 13 can join. If the date of birth shows someone is under 13, sign-up stops on their own device and nothing is sent or kept.</p>
      <p>From 13 to 17, a parent or guardian must agree first. We then keep only the month that person turns 18, so that live broadcasts and gifts stay closed to them. For adults we keep nothing about age. If you believe a child under 13 has an account, report the profile and we will delete it.</p>
      <h2>What everyone can see</h2>
      <p>Your name, profile and photo, reels, updates, listings, requests, comments and reviews, and how many followers, likes and votes you have. Your country and city, how many deals you have finished as a seller, and how fast you usually answer. If you make a QR menu, the phone number you put on it is open to everyone.</p>
      <h2>What stays private</h2>
      <p>Your email address, password and saved posts. Only signed-in members can open your phone number, you can hide it, and each member can open a limited number a day. We keep a short record of who opened which number, to stop people collecting them. When you like, comment, follow or tag someone, that person is told it was you, but there is no public list. Nobody is told how you voted on a reel.</p>
      <p>Messages can be read only by the two people in the conversation on the site. The people who run Portal’s database can reach stored data, and only do so to fix a fault, look into a report or follow the law.</p>
      <p>A deal can be read only by the buyer and the seller. The Portal team sees how many deals each seller finished in the last week and their total, not what was agreed. Only you can see your saved searches.</p>
      <h2 id="identity">Identity photos and papers</h2>
      <p>Your ID and face photos go to a private store. They are never on a public link and other members can’t open them. Only our team can, and every time is written down. We don’t use them for anything but confirming who you are.</p>
      <p>Photos of papers for a listing are kept the same way. We use them only to check that you may offer it, and delete them when the listing is deleted.</p>
      <h2 id="deals">Keeping deals safe</h2>
      <p>When you sign in, and when you send, accept or finish a deal, we write down the time, your internet address, your browser and a random number for your device. With each deal we also note how old your account is. If something looks unusual, such as a buyer and a seller on one phone, the deal waits for a person on our team. A computer never closes your account or refuses your deal by itself. Sign-in details go after 90 days. Details of a deal stay with the deal.</p>
      <p>We also notice when an account acts faster or more evenly than a person can, and tell our team.</p>
      <h2>What we count</h2>
      <p>Nothing until you tap Accept. If you do, we count the pages you open, and sellers see how many people viewed theirs, never who. Reject works just as well, and you can change your mind at the bottom of any page. The <Link href="/cookies">cookie policy</Link> has the details.</p>
      <p>When you answer a short survey, only your answer is sent, without your name, account or internet address.</p>
      <h2 id="services">Every company that receives data</h2>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Company</th><th scope="col">What it receives</th><th scope="col">Why</th></tr></thead>
          <tbody>{SERVICES.map((s) => <tr key={s.name}><th scope="row">{s.name}<br /><span className="quiet">{s.where}</span></th><td>{s.what}</td><td>{s.why}</td></tr>)}</tbody>
        </table>
      </div>
      <p>We send each one only what the table says. There are no advertising companies on this list, and none of their tracking code runs on our pages. Some are outside Nigeria, so your data may be handled abroad.</p>
      <h2>Photos, videos and live practice</h2>
      <p>Location data is removed from photos and videos before they are uploaded. When you practise going live, your camera and microphone stay on your device: nothing is recorded or sent.</p>
      {navonOn() && <>
        <h2 id="navon">Navon, our AI search helper</h2>
        <p>What you write to Navon goes to Anthropic, an AI company in the United States, so that it can answer. Navon can’t see your messages, profile or phone number. We count how many questions you ask in a day.</p>
        {trainingOn() ? (
          <p>If you leave “Keep this chat to train Navon” on, we keep your questions and Navon’s answers for up to a year, with those of our owner’s other projects, to train and improve Navon. A code stands in for your account. We remove phone numbers, email addresses and amounts that we recognise, but other words stay as you wrote them. Turn the switch off and nothing from that point is kept. Deleting your account deletes the chats too, but a copy already used for training can’t be taken back.</p>
        ) : <p>We don’t keep the chat.</p>}
      </>}
      <h2>Emails</h2>
      <p>We email you to confirm your address or reset your password. Emails about matches or your week come only if you turn them on, and every one has a link that stops them in one tap.</p>
      <h2>Keeping your account safe</h2>
      <p>Passwords are stored scrambled. When you choose one, we check it against known leaks. Only the first five characters of a scrambled copy are sent, never your password. We use your internet address to limit sign-in attempts.</p>
      <h2>How long we keep things</h2>
      <ul>
        <li>Your account and posts: until you delete them.</li>
        <li>Agreed and finished deals, and any payments: until the end of the seventh year after. Tax law asks for at least six years after the tax year (Nigeria Tax Administration Act 2025, section 31).</li>
        <li>A confirmed identity check: five years after you leave, as the Money Laundering (Prevention and Prohibition) Act 2022, section 8, asks of the businesses it covers.</li>
        <li>Your phone number, as a scramble that can’t be read back: for good, so that it can’t open a second account.</li>
        <li>Anything needed for an open dispute, a fraud case or an order from a court or the police: until the case is closed.</li>
        <li>Counts of visitors: 35 days. Days a member used Portal: 100 days.</li>
        <li>Copies kept by our database company for emergencies: a short time after you delete, then they are overwritten.</li>
      </ul>
      <h2>Your rights, and deleting everything</h2>
      <p>You can see and change your details in your account. <Link href="/account/delete">Delete my account</Link> removes your profile, posts, photos, videos, comments, votes, likes, reviews, saved searches, menu and conversations from the database, not only from the page. If you have finished deals or a confirmed identity, your account becomes inactive and only those records stay, for the times above. In Nigeria you can also complain to the Nigeria Data Protection Commission.</p>
      <p>Questions? See <Link href="/business">who runs Portal</Link>.</p>
    </Policy>
  );
}
