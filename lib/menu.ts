import type { ArtKind, IconName } from '@/components/icons';
import type { Category } from './catalog';

/** Everything a visitor can go to, in groups. The menu, the quick menu and the foot of the page all read this. */
export type Place = { href: string; name: string; icon?: IconName; kind?: ArtKind; navon?: true };
const kind = (key: Category, name: string): Place => ({ href: `/browse?category=${key}`, name, kind: key });

export const EXPLORE: { name: string; items: Place[] }[] = [
  { name: 'Homes', items: [kind('homes_rent', 'Homes to rent'), kind('roommates', 'Roommates'), kind('homes_sale', 'Homes for sale'), kind('land', 'Land'), { href: '/campus', name: 'Near my campus', kind: 'campus' }] },
  { name: 'Cars and gadgets', items: [kind('car_hire', 'Car hire'), kind('car_repair', 'Car repairs'), kind('gadgets', 'Gadgets'), kind('gadget_repair', 'Gadget repairs')] },
  { name: 'People who can help', items: [kind('home_repair', 'Home repairs'), kind('ac_equipment', 'AC and equipment'), kind('beauty', 'Beauty and photos'), kind('tutors', 'Tutors'), kind('online_services', 'Online services')] },
  { name: 'More ways in', items: [{ href: '/requests', name: 'What people want', kind: 'requests' }, { href: '/navon', name: 'Ask Navon', icon: 'spark', navon: true }, { href: '/live', name: 'Live', icon: 'live' }, { href: '/browse', name: 'See everything', kind: 'everything' }] },
];
export const ACTIONS: Place[] = [
  { href: '/sell', name: 'Post a listing', icon: 'tag' }, { href: '/requests/new', name: 'Post a request', icon: 'ask' }, { href: '/post/new', name: 'Post a reel or update', icon: 'reels' },
];
export const MINE: { name: string; items: Place[] }[] = [
  { name: 'Yours', items: [{ href: '/saved', name: 'Saved', icon: 'save' }, { href: '/deals', name: 'Deals and receipts', icon: 'deal' }, { href: '/account/searches', name: 'Saved searches', icon: 'search' }] },
  { name: 'Selling', items: [{ href: '/account/report', name: 'Your week', icon: 'chart' }, { href: '/account/menu', name: 'QR menu', icon: 'qr' }, { href: '/account/plan', name: 'Your plan', icon: 'card' }] },
  { name: 'Settings', items: [{ href: '/account/profile', name: 'Edit profile', icon: 'user' }, { href: '/account/look', name: 'Dark mode and text size', icon: 'moon' }, { href: '/account/security', name: 'Sign-in and security', icon: 'shield' }] },
];
export const HELP: Place[] = [
  { href: '/safety', name: 'Stay safe', icon: 'shield' }, { href: '/privacy', name: 'Privacy policy', icon: 'file' }, { href: '/terms', name: 'Terms of service', icon: 'file' },
  { href: '/refunds', name: 'Refund policy', icon: 'card' }, { href: '/cookies', name: 'Cookie policy', icon: 'gear' }, { href: '/account/delete', name: 'Delete my account', icon: 'bin' },
];
