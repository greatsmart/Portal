import type { Metadata } from 'next';
import { Icon, type IconName } from '@/components/icons';

export const metadata: Metadata = { title: 'From the makers of Portal', description: 'Other things made by the people who run Portal.' };

// Our own projects. They are shown here with that label, and never mixed into the search as if they were members' listings.
const OURS: { name: string; about: string; icon: IconName; link: string; action: string }[] = [
  { name: 'Exploits Study Group', icon: 'spark', about: 'Past questions, five practice questions a day and an AI tutor, with a group of students who answer.', link: 'https://exploits-study-group.vercel.app/', action: 'Start studying' },
  { name: 'Solvaura', icon: 'chat', about: 'Lunch ordered in a WhatsApp chat and brought to your hostel, for students in Port Harcourt. Opens on 15 January 2027.', link: 'https://solvaura-showcase.vercel.app/', action: 'See how it works' },
  { name: 'AI Agency Studio', icon: 'tag', about: 'Chatbots, booking assistants and automation, built for your business.', link: 'https://ai-aos-showcase.vercel.app/', action: 'See the demos' },
];

export default function Makers() {
  return (
    <div className="narrow page">
      <h1>From the makers of Portal</h1>
      <p className="lead">These are our own projects. The people behind Portal run them and earn from them.</p>
      <ul className="queue makers">
        {OURS.map((p) => (
          <li key={p.name}>
            <Icon name={p.icon} size={28} />
            <div><h2>{p.name}</h2><p>{p.about}</p></div>
            <a className="button button-quiet" href={p.link} target="_blank" rel="noreferrer">{p.action}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
