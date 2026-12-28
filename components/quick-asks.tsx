'use client';

const ASKS = [
  ['Arrange a visit', 'Hello, I would like to come and see this. Which days and times suit you?'],
  ['Is it available?', 'Hello, I saw this on Portal. Is it still available?'],
  ['Ask for the best price', 'Hello, I am interested in this. What is your best price?'],
] as const;

/** Fills the message box with a common opening, which can still be edited. */
export function QuickAsks() {
  return (
    <div className="quick">
      {ASKS.map(([name, words]) => (
        <button key={name} type="button" onClick={(event) => {
          const box = event.currentTarget.form?.elements.namedItem('body');
          if (box instanceof HTMLTextAreaElement) { box.value = words; box.focus(); }
        }}>{name}</button>
      ))}
    </div>
  );
}
