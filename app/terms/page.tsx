import type { Metadata } from 'next';
import Link from 'next/link';
import { Policy } from '@/components/legal';

export const metadata: Metadata = { robots: { index: true }, title: 'Terms of service', description: 'The rules for using Portal, in plain words.', alternates: { canonical: '/terms' } };

export default function Terms() {
  return (
    <Policy title="Terms of service" now="/terms">
      <h2>What Portal does</h2>
      <p>Portal helps people in any country find each other. The deal is between you and the other person. Portal does not own, sell, rent or repair anything listed here, and does not handle payments.</p>
      <h2>Who can use it</h2>
      <ul>
        <li>You must be 13 or older. Give your real date of birth.</li>
        <li>From 13 to 17, a parent or guardian must agree before you join, and should make any deal with you.</li>
        <li>You must be 18 or older to go live, send gifts or buy a paid plan.</li>
        <li>One account for each person or business. Don’t pretend to be someone else, or to work for Portal.</li>
      </ul>
      <h2>What it costs</h2>
      <p>Joining, posting and messaging are free. If we add a paid plan, you will see the full price, the next payment date and how to cancel beside the button, before you pay. Nothing starts by itself after a free trial, and there are no added fees.</p>
      <h2>If you post</h2>
      <ul>
        <li>Only post what you have the right to sell, rent or do.</li>
        <li>Gadgets must be yours to sell. No stolen phones, no devices locked to someone else’s account, and no fakes sold as originals.</li>
        <li>Use true details, your own photos and the real price, including any extra fees.</li>
        <li>Don’t promise what you can’t prove, such as a health result or a sure profit.</li>
        <li>Only film your own work and places you may show. Ask before you film people, and keep house numbers and plates out of the video.</li>
        <li>Use music and pictures you have the right to use.</li>
        <li>We look at homes, land, rooms and car hire, and a new member’s first posts, before they show. This includes reels, updates and requests. That isn’t a promise that the offer is good.</li>
        <li>You must be 18 or older to offer homes, land, rooms or cars.</li>
        <li>Mark a listing as taken once it has gone.</li>
      </ul>
      <h2>Everyone</h2>
      <ul>
        <li>No scams, stolen goods, threats, insults or spam, in posts, comments or messages.</li>
        <li>No fake reviews, and no payment for reviews, likes or followers.</li>
        <li>Don’t collect other people’s phone numbers or details.</li>
      </ul>
      <h2>Deals and reviews</h2>
      <ul>
        <li>A deal on Portal is a written record of what two people agreed. Portal is not part of it, and does not take, hold or check the money.</li>
        <li>If a deal looks unusual, we can pause its record while a person looks at it. That doesn’t close your account, and we tell you on the deal.</li>
        <li>Only confirm a deal as finished when you have what you agreed. Don’t record deals that didn’t happen.</li>
        <li>Only someone who finished a deal with you can review you, and you can’t pay to remove a review.</li>
        <li>You must follow the laws of the country you are in, including tax and any licence your work needs.</li>
      </ul>
      <h2>Live and gifts</h2>
      <ul>
        <li>Gifts are free points. They can’t be bought, sold or turned into money.</li>
        <li>Never ask for a deposit or any other payment during a live.</li>
      </ul>
      <h2>What is yours stays yours</h2>
      <p>You own what you post. You let Portal show it on Portal and in links people share, until you delete it.</p>
      <h2>When rules are broken</h2>
      <p>When several members report a post, it is hidden until a person on our team has looked. That doesn’t close the account.</p>
      <p>We can hide posts and videos, delete comments, remove a badge or close an account. We may share information with the police when the law requires it.</p>
      <h2>Leaving</h2>
      <p>You can <Link href="/account/delete">delete your account</Link> at any time, without asking us. If you have made deals, the law can require us to keep those records for some years. They stay closed away, and your page is gone. Money questions are in the <Link href="/refunds">refund policy</Link>.</p>
      <p>Nothing here takes away rights that the law gives you.</p>
    </Policy>
  );
}
