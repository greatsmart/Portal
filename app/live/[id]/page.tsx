import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LiveRoomView } from '@/components/live-room';
import { relationsTo } from '@/lib/data';
import { liveRooms } from '@/lib/live';
import { isLive } from '@/lib/supabase/config';

const find = (id: string) => (isLive ? undefined : liveRooms.find((room) => room.id === id));

export async function generateMetadata({ params }: PageProps<'/live/[id]'>): Promise<Metadata> {
  const room = find((await params).id);
  return room ? { title: `${room.host.name} is live`, description: room.title } : {};
}

export default async function Room({ params }: PageProps<'/live/[id]'>) {
  const room = find((await params).id);
  if (!room) notFound();
  const follows = await relationsTo([room.host.id]);
  return <LiveRoomView room={room} follows={follows.length > 0} />;
}
