import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Rules' };

export default function Terms() {
  return (
    <div className="narrow page prose">
      <h1>Rules for using Portal</h1>
      <p className="notice">Draft. A lawyer will review these rules before Portal launches.</p>
      <h2>What Portal does</h2>
      <p>Portal helps people in any country find each other. The deal is between you and the other person. Portal does not own, sell, rent or repair anything listed here, and does not handle payments.</p>
      <h2>If you post</h2>
      <ul>
        <li>Only post what you have the right to sell, rent or do.</li>
        <li>Gadgets must be yours to sell. No stolen phones, no devices locked to someone else’s account, and no fakes sold as originals.</li>
        <li>Use true details, your own photos and the real price, including any extra fees.</li>
        <li>Only film your own work and places you may show. Ask before you film people, and keep house numbers and plates out of the video.</li>
        <li>Use music you have the right to use.</li>
        <li>Mark a listing as taken once it has gone.</li>
      </ul>
      <h2>Everyone</h2>
      <ul>
        <li>No scams, stolen goods, threats, insults or spam, in posts, comments or messages.</li>
        <li>No fake reviews, and no payment for reviews, likes or followers.</li>
        <li>One account for each person or business. Don’t pretend to be someone else, or to work for Portal.</li>
        <li>Don’t collect other people’s phone numbers or details.</li>
      </ul>
      <h2>Deals and reviews</h2>
      <ul>
        <li>A deal on Portal is a written record of what two people agreed. Portal is not part of it, and does not take, hold or check the money.</li>
        <li>Only confirm a deal as finished when you have what you agreed. Don’t record deals that didn’t happen.</li>
        <li>You must follow the laws of the country you are in, including tax and any licence your work needs.</li>
      </ul>
      <h2>Live and gifts</h2>
      <ul>
        <li>You must be 18 or older to go live or send gifts.</li>
        <li>Gifts are free points. They can’t be bought, sold or turned into money.</li>
        <li>Never ask for a deposit or any other payment during a live.</li>
      </ul>
      <h2>When rules are broken</h2>
      <p>We can hide posts and videos, delete comments, remove a badge or close an account. We may share information with the police when the law requires it.</p>
    </div>
  );
}
