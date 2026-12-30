import type { Metadata } from 'next';
import { navonOn } from '@/lib/navon';
import { trainingOn } from '@/lib/navon-training';

export const metadata: Metadata = { title: 'Your data' };

export default function Privacy() {
  return (
    <div className="narrow page prose">
      <h1>How your data is used</h1>
      <p className="notice">Draft. A lawyer will review this page before Portal launches.</p>
      <h2>What everyone can see</h2>
      <p>Your name, profile and photo, reels, updates, listings, requests, comments and reviews, and how many followers, likes and votes you have. Your country and city, how many deals you have finished as a seller, and how fast you usually answer. If you make a QR menu, the phone number you put on it is open to everyone.</p>
      <h2>What stays private</h2>
      <p>Your email address, password and saved posts. If you add a phone number, only signed-in members can open it, and each member can open a limited number a day. We keep a short record of who opened which number, to stop people collecting them. When you like, comment, follow or tag someone, that person is told it was you, but there is no public list. Nobody is told how you voted on a reel.</p>
      <p>Messages can be read only by the two people in the conversation on the site. The people who run Portal’s database can reach stored data, and only do so to fix a fault, look into a report or follow the law.</p>
      <p>A deal can be read only by the buyer and the seller. The Portal team sees how many deals each seller finished in the last week and their total, not what was agreed. Only you can see your saved searches.</p>
      <h2>What we count</h2>
      <p>Sellers see how many people viewed their pages, never who. To count each visitor once, we turn their account or internet address and browser into a scrambled code that changes every day, and delete the counts after 35 days. We also note the days on which a member used Portal, for up to 100 days, to see how many people come back.</p>
      <p>We only send you emails about matches or your week if you turn them on. An email company delivers them for us and receives your address to do so.</p>
      <h2>What we don’t collect</h2>
      <p>We don’t store ID documents or payment details. Location data is removed from photos and videos before they are uploaded. When you practise going live, your camera and microphone stay on your device: nothing is recorded or sent.</p>
      {navonOn() && <>
        <h2 id="navon">Navon, our AI search helper</h2>
        <p>What you write to Navon goes to Anthropic, an AI company in the United States, so that it can answer. Navon can’t see your messages, profile or phone number. We count how many questions you ask in a day.</p>
        {trainingOn() ? (
          <p>If you leave “Keep this chat to train Navon” on, we keep your questions and Navon’s answers for up to a year, with those of our owner’s other projects, to train and improve Navon. A code stands in for your account. We remove phone numbers, email addresses and amounts that we recognise, but other words stay as you wrote them. Turn the switch off and nothing from that point is kept. Deleting your account deletes the chats too, but a copy already used for training can’t be taken back.</p>
        ) : <p>We don’t keep the chat.</p>}
      </>}
      <h2>Cookies</h2>
      <p>Portal uses cookies only to keep you signed in. There are no advertising trackers.</p>
      <h2>Keeping your account safe</h2>
      <p>Passwords are stored scrambled. When you choose one, we check it against known leaks with a service called Have I Been Pwned. It receives only the first five characters of a scrambled copy, never your password. We use your internet address to limit sign-in attempts.</p>
      <h2>Leaving</h2>
      <p>You can delete your account from your profile page. That deletes your profile, posts, photos, videos, comments, votes, likes, reviews, deals, saved searches, menu and conversations.</p>
    </div>
  );
}
