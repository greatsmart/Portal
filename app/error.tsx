'use client';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="tight page">
      <h1>This page didn’t load</h1>
      <p>Check your connection, then try again.</p>
      <button className="button" onClick={reset}>Try again</button>
    </div>
  );
}
