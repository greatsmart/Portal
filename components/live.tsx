'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { markRead, markSeen } from '@/app/actions';

/** Keeps an open conversation up to date, scrolls to the newest message and marks it as read. */
export function KeepFresh({ conversation, newest }: { conversation: string; newest: number }) {
  const router = useRouter();
  useEffect(() => {
    document.getElementById('newest')?.scrollIntoView({ block: 'nearest' });
    void markRead(conversation).then(() => router.refresh());
  }, [conversation, newest, router]);
  useEffect(() => {
    const timer = setInterval(() => { if (document.visibilityState === 'visible') router.refresh(); }, 8000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}

/** Clears the activity count once the page has been opened. The new ones stay marked until the next visit. */
export function MarkSeen() {
  useEffect(() => { void markSeen(); }, []);
  return null;
}
