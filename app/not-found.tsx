import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="tight page">
      <h1>This page isn’t here</h1>
      <p>The listing may have been taken down, or the link may be wrong.</p>
      <Link className="button" href="/browse">Browse listings</Link>
    </div>
  );
}
