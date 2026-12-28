import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Rules' };

export default function Terms() {
  return (
    <div className="narrow page prose">
      <h1>Rules for using Portal</h1>
      <p className="notice">Draft. A lawyer will review these rules before Portal launches.</p>
      <h2>What Portal does</h2>
      <p>Portal helps people in Port Harcourt find each other. The deal is between you and the other person. Portal does not own, sell, rent or repair anything listed here, and does not handle payments.</p>
      <h2>If you post</h2>
      <ul>
        <li>Only post what you have the right to sell, rent or do.</li>
        <li>Use true details, your own photos and the real price, including any extra fees.</li>
        <li>Mark a listing as taken once it has gone.</li>
      </ul>
      <h2>Everyone</h2>
      <ul>
        <li>No scams, stolen goods, threats, insults or spam, in posts, comments or messages.</li>
        <li>No fake reviews, and no payment for reviews, likes or followers.</li>
        <li>One account for each person or business.</li>
      </ul>
      <h2>When rules are broken</h2>
      <p>We can hide posts, delete comments, remove a badge or close an account. We may share information with the police when the law requires it.</p>
    </div>
  );
}
