import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Your data' };

export default function Privacy() {
  return (
    <div className="narrow page prose">
      <h1>How your data is used</h1>
      <p className="notice">Draft. A lawyer will review this page before Portal launches.</p>
      <h2>What everyone can see</h2>
      <p>Your name, profile, listings, requests and reviews. Your phone number too, if you choose to add it.</p>
      <h2>What stays private</h2>
      <p>Your email address and password. Messages can be read only by the two people in the conversation on the site. The people who run Portal’s database can reach stored data, and only do so to fix a fault, look into a report or follow the law.</p>
      <h2>What we don’t collect</h2>
      <p>We don’t store ID documents or payment details. Location data is removed from photos before they are uploaded.</p>
      <h2>Cookies</h2>
      <p>Portal uses cookies only to keep you signed in. There are no advertising trackers.</p>
      <h2>Leaving</h2>
      <p>You can delete your account from your profile page. That deletes your profile, posts, photos, reviews and conversations.</p>
    </div>
  );
}
