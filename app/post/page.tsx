import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';

export const metadata: Metadata = { title: 'Post' };

const CHOICES = [
  ['/sell', 'tag', 'Offer something', 'A home, a room, a car, a gadget or your work. People find it and message you.'],
  ['/requests/new', 'ask', 'Ask for something', 'Say what you need and what you can pay. Sellers message you.'],
  ['/post/new', 'reels', 'Share a reel or an update', 'A video, photos or a few words for people who follow you.'],
  ['/live/new', 'live', 'Go live', 'Show people around while they ask questions.'],
] as const;

export default function ChoosePost() {
  return (
    <div className="narrow page">
      <h1>What do you want to do?</h1>
      <ul className="choices">
        {CHOICES.map(([href, icon, name, text]) => (
          <li key={href}><Icon name={icon} size={26} /><div><h2><Link href={href}>{name}</Link></h2><p>{text}</p></div><Icon name="right" size={20} /></li>
        ))}
      </ul>
    </div>
  );
}
