import type { Metadata } from 'next';
import { CREDITS } from '@/lib/credits';

export const metadata: Metadata = { title: 'Photo credits' };

export default function PhotoCredits() {
  return (
    <div className="narrow page">
      <h1>Photo credits</h1>
      <p className="lead">The photos in this preview only stand in for real listings. They don’t show homes, cars or work on offer here.</p>
      <p>Each one is shared under the <a href="https://creativecommons.org/licenses/by/2.0/">Creative Commons Attribution 2.0</a> licence. We resized them, and the site crops some to fit. The sample reels and lives are made from these same photos, with movement, words and our own music added.</p>
      <ul className="credits">
        {CREDITS.map((c) => <li key={c.file}><img src={`/sample/${c.file}.webp`} alt="" loading="lazy" /><p><a href={c.url}>{c.title}</a> by {c.by}</p></li>)}
      </ul>
    </div>
  );
}
