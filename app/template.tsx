import { ViewTransition } from 'react';

/** Pages glide into each other instead of snapping. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter="page-in" exit="page-out" default="none"><div>{children}</div></ViewTransition>;
}
