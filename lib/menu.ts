import type { ArtKind, IconName } from '@/components/icons';
import { CATEGORIES, type Category } from './catalog';

/** Everything a visitor can go to, in groups. The menu, the quick menu and the foot of the page all read this. */
export type Place = { href: string; name: string; icon?: IconName; kind?: ArtKind; navon?: true };
const kind = (key: Category): Place => ({ href: `/browse?category=${key}`, name: CATEGORIES[key].name, kind: key });

export const EXPLORE: { name: string; items: Place[] }[] = [
  { name: 'Homes', items: [kind('homes_rent'), kind('roommates'), kind('homes_sale'), kind('land'), { href: '/campus', name: 'Campus', kind: 'campus' }] },
  { name: 'Cars and gadgets', items: [kind('car_hire'), kind('car_repair'), kind('gadgets'), kind('gadget_repair')] },
  { name: 'People who can help', items: [kind('home_repair'), kind('ac_equipment'), kind('beauty'), kind('tutors'), kind('online_services')] },
  { name: 'More ways in', items: [{ href: '/requests', name: 'Wanted now', kind: 'requests' }, { href: '/navon', name: 'Ask Navon', icon: 'spark', navon: true }, { href: '/live', name: 'Live', icon: 'live' }, { href: '/browse', name: 'See everything', kind: 'everything' }] },
];
export const ACTIONS: Place[] = [
  { href: '/sell', name: 'Post a listing', icon: 'tag' }, { href: '/requests/new', name: 'Post a request', icon: 'ask' }, { href: '/post/new', name: 'Post a reel or update', icon: 'reels' },
];
export const MINE: { name: string; items: Place[] }[] = [
  { name: 'Yours', items: [{ href: '/saved', name: 'Saved', icon: 'save' }, { href: '/deals', name: 'Deals and receipts', icon: 'deal' }, { href: '/account/searches', name: 'Saved searches', icon: 'search' }] },
  { name: 'Selling', items: [{ href: '/account/report', name: 'Your week', icon: 'chart' }, { href: '/account/menu', name: 'QR menu', icon: 'qr' }, { href: '/account/plan', name: 'Your plan', icon: 'card' }] },
  { name: 'Settings', items: [{ href: '/account/checks', name: 'Confirm who you are', icon: 'check' }, { href: '/account/profile', name: 'Edit profile', icon: 'user' }, { href: '/account/look', name: 'Dark mode and text size', icon: 'moon' }, { href: '/account/security', name: 'Sign-in and security', icon: 'shield' }] },
];
export const HELP: Place[] = [
  { href: '/safety', name: 'Stay safe', icon: 'shield' }, { href: '/privacy', name: 'Privacy policy', icon: 'file' }, { href: '/terms', name: 'Terms of service', icon: 'file' },
  { href: '/refunds', name: 'Refund policy', icon: 'card' }, { href: '/cookies', name: 'Cookie policy', icon: 'gear' }, { href: '/account/delete', name: 'Delete my account', icon: 'bin' },
];
