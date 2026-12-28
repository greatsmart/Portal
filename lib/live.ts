import { sampleListings, samplePeople } from './sample';
import type { ListingBrief, Person } from './types';

export type Said = { who: Person; text: string; gift?: string };
export type LiveRoom = {
  id: string; host: Person; title: string; video: string; poster: string; watching: number; listings: ListingBrief[]; script: Said[]; asks: string[];
};

// Made-up live rooms for the preview.
const who = (handle: string) => samplePeople.find((p) => p.handle === handle)!;
const [homes, cars, boma, femi, tamuno, chidi] = ['garden-city-homes', 'bright-wheels', 'boma-w', 'femi-o', 'tamuno-build', 'chidi-autos'].map(who);
const listing = (n: number) => sampleListings[n - 1];

export const liveRooms: LiveRoom[] = [
  {
    id: 'flat-tour', host: homes, title: 'Walking through the New GRA flat. Ask me anything', video: '/reels/live-flat.mp4', poster: '/reels/live-flat.webp', watching: 248,
    listings: [listing(1), listing(11), listing(12)],
    asks: ['Show the bathroom', 'How much in all?', 'Is there water?', 'Can friends share it?'],
    script: [
      { who: femi, text: 'Good evening from Old GRA 👋' },
      { who: boma, text: 'Please show the kitchen again' },
      { who: homes, text: 'Coming to the kitchen now, one second' },
      { who: chidi, text: 'That ceiling is clean' },
      { who: boma, text: 'sent Party jollof', gift: '🍛' },
      { who: homes, text: 'Boma! Thank you o 😂' },
      { who: femi, text: 'How is the light on this street?' },
      { who: homes, text: 'Prepaid meter. We had about 16 hours yesterday' },
      { who: tamuno, text: 'Whoever did that tiling tried' },
      { who: femi, text: '@boma-w three of us can split this' },
      { who: boma, text: 'I was thinking the same thing' },
      { who: femi, text: 'sent Bole and fish', gift: '🐟' },
      { who: homes, text: 'Viewings are on Saturday from 10am. Nobody pays before they see it' },
    ],
  },
  {
    id: 'weekend-cars', host: cars, title: 'Weekend cars. First come, first drive', video: '/reels/live-cars.mp4', poster: '/reels/live-cars.webp', watching: 131,
    listings: [listing(2), listing(9)],
    asks: ['Show the inside', 'How much a day?', 'Does it come with a driver?', 'Is the AC good?'],
    script: [
      { who: boma, text: 'The black one 😍' },
      { who: chidi, text: 'Serviced it last week. That engine is sweet' },
      { who: cars, text: 'You heard the man 😂' },
      { who: femi, text: 'Is it free on Saturday?' },
      { who: cars, text: 'Saturday morning is free. Send me a message' },
      { who: femi, text: 'sent Keke ride', gift: '🛺' },
      { who: cars, text: 'Keke! I felt that 😭' },
      { who: tamuno, text: 'How many people can enter?' },
      { who: cars, text: 'Seven, with small bags' },
      { who: boma, text: 'sent Fire', gift: '🔥' },
    ],
  },
];
