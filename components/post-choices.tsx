import Link from 'next/link';
import { Icon } from './icons';
import { Sheet } from './sheet';

const MAIN = [
  ['/sell', 'store', 'List or offer something', 'Sell, rent or service', 'Sell a gadget, rent out a flat, hire out a car, or offer your work.', 'blue'],
  ['/requests/new', 'wanted', 'Post a request', 'Wanted now', 'Tell sellers what you need, your area and your budget.', 'amber'],
] as const;
const MORE = [
  ['/post/new', 'video', 'Record or upload a reel', 'Show off your space or your work, or share an update.'],
  ['/live/new', 'live', 'Go live', 'Show people around while they ask questions.'],
] as const;

/** Offering and asking are the two big choices. Everything else sits below them. */
export const PostChoices = () => (
  <div className="posting">
    <ul className="posting-main">
      {MAIN.map(([href, icon, name, tag, text, tone]) => (
        <li key={href} data-tone={tone}><span className="posting-icon"><Icon name={icon} size={25} /></span><div><h3><Link href={href}>{name}</Link></h3><span className="tag">{tag}</span><p>{text}</p></div><Icon name="right" size={19} /></li>
      ))}
    </ul>
    <ul className="posting-more">
      {MORE.map(([href, icon, name, text]) => (
        <li key={href}><span className="posting-icon"><Icon name={icon} /></span><div><h3><Link href={href}>{name}</Link></h3><p>{text}</p></div><Icon name="right" size={19} /></li>
      ))}
    </ul>
  </div>
);

export const PostButton = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <Sheet className={className} title="What would you like to post?" button={children}><PostChoices /></Sheet>
);
