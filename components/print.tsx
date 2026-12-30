'use client';

export const PrintButton = ({ children }: { children: React.ReactNode }) => (
  <button type="button" className="button button-quiet" onClick={() => window.print()}>{children}</button>
);
